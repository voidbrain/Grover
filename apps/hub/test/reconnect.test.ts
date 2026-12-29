import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { after, before, test } from 'node:test';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { CommandTimeout } from '../src/agents.ts';

let hub: RunningHub;
let agent: Agent;
const dir = mkdtempSync(join(tmpdir(), 'grover-reconnect-'));

async function until(check: () => boolean, what: string, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

before(async () => {
  hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 300,
    }),
  );
  seedDemo(hub.store, 'pi-1');
  const token = hub.store.issueAgentToken('pi-1');
  agent = new Agent(
    {
      agentId: 'pi-1',
      token,
      hubUrl: `mqtt://127.0.0.1:${hub.mqttPort}`,
      stateDir: join(dir, 'agent'),
      drivers: 'mock',
      version: 'test',
    },
    new MockDrivers(),
  );
  await agent.start();
  await until(() => hub.agents.view('pi-1').configCurrent, 'agent online with current config', 5000);
});

after(async () => {
  await agent.stop();
  await hub.close();
});

// B-039: the agent is subscribed at QoS 1 with a persistent session. A command the hub gave up on (its timeout told the
// user it failed) must not run when the agent reconnects later.
test('a command the hub timed out on does not run when the agent reconnects (B-039)', async () => {
  const stream = (agent as unknown as { client: { stream: Duplex } }).client.stream;
  // The agent drops off without a close: the broker still counts it online, so the hub sends the command.
  stream.pause();
  assert.ok(hub.agents.isOnline('pi-1'));
  await assert.rejects(
    hub.agents.command('pi-1', { kind: 'run', actuatorId: 'pump-grow', durationMs: 200, source: 'manual' }),
    CommandTimeout,
  );

  // Now the connection breaks for good, and the agent reconnects (its client retries every 5 s).
  stream.destroy();
  await until(() => !agent.state.connected, 'the agent to see the drop', 2000);
  // Time for a second try too, should the first one be lost.
  await until(() => agent.state.connected, 'the agent to reconnect', 16_000);

  // Give a redelivered command time to run, then look for it.
  await new Promise((r) => setTimeout(r, 1500));
  assert.deepEqual(
    hub.store.actuations(0, 'pump-grow'),
    [],
    'the pump ran for a command the hub had reported as failed',
  );
});

// B-039, owner decision 2026-12-21: Stop all keeps reliable delivery (QoS 1), so one sent while the agent is gone still
// turns everything off when it reconnects; every other command is QoS 0.
test('Stop all is sent at QoS 1 and delivered on reconnect; an ordinary command is QoS 0 (B-039)', async () => {
  type Packet = { topic: string; payload: Buffer; qos: number };
  const broker = (hub.agents as unknown as { broker: { publish: (p: Packet, cb: () => void) => void } }).broker;
  const sent: { kind: string; id: string; qos: number }[] = [];
  const publish = broker.publish.bind(broker);
  broker.publish = (p, cb) => {
    if (p.topic.endsWith('/commands')) {
      const cmd = JSON.parse(p.payload.toString()) as { kind: string; id: string };
      sent.push({ kind: cmd.kind, id: cmd.id, qos: p.qos });
    }
    publish(p, cb);
  };
  const acked = new Set<string>();
  const onPublish = (p: Packet): void => {
    if (p.topic.endsWith('/acks')) acked.add((JSON.parse(p.payload.toString()) as { id: string }).id);
  };
  const events = broker as unknown as {
    on(e: 'publish', f: (p: Packet) => void): void;
    off(e: 'publish', f: (p: Packet) => void): void;
  };
  events.on('publish', onPublish);
  try {
    await until(() => agent.state.connected, 'the agent to be connected', 16_000);
    await hub.agents.command('pi-1', { kind: 'switch', actuatorId: 'pump-grow', on: false, source: 'manual' });

    const stream = (agent as unknown as { client: { stream: Duplex } }).client.stream;
    stream.pause();
    await assert.rejects(hub.agents.command('pi-1', { kind: 'stop_all', source: 'manual' }), CommandTimeout);
    stream.destroy();
    await until(() => !agent.state.connected, 'the agent to see the drop', 2000);
    await until(() => agent.state.connected, 'the agent to reconnect', 16_000);

    assert.deepEqual(
      sent.map((s) => [s.kind, s.qos]),
      [
        ['switch', 0],
        ['stop_all', 1],
      ],
    );
    const stop = sent[1]!;
    await until(() => acked.has(stop.id), 'the agent to run the Stop all sent while it was gone', 5000);
  } finally {
    broker.publish = publish;
    events.off('publish', onPublish);
  }
});

// B-057: while the broker handed a returning agent what had waited for it, the hub published its config, so that message
// was handed over twice; when the agent confirmed the first copy before the second was written, the broker found "no such
// packet" and dropped the agent for another 5 s. A second copy is held back here until the first one is confirmed.
test('an agent that comes back is not dropped again while it gets its config and a waiting Stop all (B-057)', async () => {
  type Sent = { brokerCounter: number };
  const { broker } = hub.agents as unknown as {
    broker: {
      persistence: { outgoingUpdate: (client: unknown, packet: Sent) => Promise<void> };
      on(e: string, f: (...a: never[]) => void): void;
      off(e: string, f: (...a: never[]) => void): void;
    };
  };
  await until(() => agent.state.connected, 'the agent to be connected', 16_000);
  const { stream } = (agent as unknown as { client: { stream: Duplex } }).client;
  stream.pause();
  await assert.rejects(hub.agents.command('pi-1', { kind: 'stop_all', source: 'manual' }), CommandTimeout);

  const confirmed = new Set<number>();
  const handed = new Set<number>();
  const errors: string[] = [];
  const onAck = (packet?: Sent): void => void (packet && confirmed.add(packet.brokerCounter));
  const onError = (_client: unknown, err: Error): void => void errors.push(err.message);
  const { persistence } = broker;
  const update = persistence.outgoingUpdate;
  persistence.outgoingUpdate = async (client, packet) => {
    const id = packet.brokerCounter;
    if (handed.has(id)) await until(() => confirmed.has(id), 'the first copy to be confirmed', 2000);
    handed.add(id);
    return update.call(persistence, client, packet);
  };
  broker.on('ack', onAck);
  broker.on('clientError', onError);
  try {
    stream.destroy();
    await until(() => !agent.state.connected, 'the agent to see the drop', 2000);
    await until(() => agent.state.connected, 'the agent to reconnect', 16_000);
    await until(() => confirmed.size >= 2, 'the Stop all and the config to be confirmed', 2000);
    await new Promise((r) => setTimeout(r, 300));
    assert.deepEqual(errors, []);
    assert.ok(agent.state.connected);
    assert.ok(hub.agents.view('pi-1').configCurrent, 'it runs the current config');
  } finally {
    persistence.outgoingUpdate = update;
    broker.off('ack', onAck);
    broker.off('clientError', onError);
  }
});

// AGENTS.md, "Known pitfalls": aedes keeps retained messages in memory, so a restarted hub has none to hand over. The
// agent gets its config again only because the hub publishes it when the agent connects.
test('a restarted hub hands its reconnecting agent the config again', async () => {
  const free = await new Promise<number>((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  const config = loadConfig({
    dbPath: join(dir, 'restart.db'),
    httpPort: 0,
    mqttPort: free,
    clientDir: join(dir, 'no-client'),
    timezone: 'UTC',
    commandTimeoutMs: 300,
  });
  const first = await startHub(config);
  seedDemo(first.store, 'pi-2');
  const restarting = new Agent(
    {
      agentId: 'pi-2',
      token: first.store.issueAgentToken('pi-2'),
      hubUrl: `mqtt://127.0.0.1:${free}`,
      stateDir: join(dir, 'agent-restart'),
      drivers: 'mock',
      version: 'test',
    },
    new MockDrivers(),
  );
  let second: RunningHub | undefined;
  try {
    await restarting.start();
    await until(() => first.agents.view('pi-2').configCurrent, 'the agent to run its config', 5000);
    await first.close();
    await until(() => !restarting.state.connected, 'the agent to see the hub go', 5000);

    // A new hub: its broker holds no retained message. "Current" means that this hub published the config the agent runs.
    second = await startHub(config);
    assert.equal(second.agents.view('pi-2').configCurrent, false);
    await until(() => restarting.state.connected, 'the agent to reconnect', 16_000);
    await until(() => second!.agents.view('pi-2').configCurrent, 'the new hub to hand over the config', 5000);
  } finally {
    await restarting.stop();
    await (second ?? first).close().catch(() => {});
  }
});
