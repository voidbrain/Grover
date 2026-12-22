import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import mqtt, { type MqttClient } from 'mqtt';
import { AgentConfig, configHash, noTentConfig, topics, type Actuator } from '@grover/contracts';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import type { ActuatorDriver } from '../../agent/src/drivers/types.ts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// B-043 (owner, 2026-12-22): an agent that loses its tent, or whose key the hub refuses for 10 minutes, switches
// everything off and forgets its settings; the hub says which agent may still be running, and holds the next one back.

const MINUTE = 60_000;
let hub: RunningHub;
let dir: string;
let auth: Record<string, string>;
const open: { stop(): Promise<unknown> }[] = [];

const newHub = (mqttPort = 0) =>
  startHub(
    loadConfig({
      dbPath: join(dir, 'hub.sqlite'),
      httpPort: 0,
      mqttPort,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 1000,
    }),
  );

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'grover-no-tent-'));
  hub = await newHub();
  seedDemo(hub.store, 'pi-1');
  // The fan is wanted on all day: an agent that still runs its schedules switches it on.
  for (const s of hub.store.listSchedules()) hub.store.deleteEntity('schedules', s.id);
  hub.store.putSchedule({
    id: 'fan-always',
    target: { type: 'actuator', actuatorId: 'fan' },
    rule: { kind: 'window', from: '00:00', to: '00:00' },
    enabled: true,
  });
  auth = { authorization: `Bearer ${hub.store.issueApiToken('test', 'full')}` };
});

afterEach(async () => {
  for (const o of open.splice(0)) await o.stop();
  await hub.close();
});

async function until(check: () => boolean, what: string, ms = 12_000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

async function api(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
  const res = await fetch(`http://127.0.0.1:${hub.httpPort}${path}`, {
    method,
    headers: { ...auth, ...(method === 'DELETE' ? {} : { 'content-type': 'application/json' }) },
    body: method === 'DELETE' ? undefined : JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

/** A real agent on mock drivers. `clock.mono` is the time it measures the refusals with. */
async function startAgent(
  agentId: string,
  {
    token = hub.store.issueAgentToken(agentId),
    drivers = new MockDrivers(),
    clock = { mono: 0 },
    port = hub.mqttPort,
  } = {},
) {
  const agent = new Agent(
    {
      agentId,
      token,
      hubUrl: `mqtt://127.0.0.1:${port}`,
      stateDir: join(dir, agentId),
      drivers: 'mock',
      version: 'test',
    },
    drivers,
    Date.now,
    () => clock.mono,
  );
  open.push(agent);
  await agent.start();
  return { agent, token, clock, saved: join(dir, agentId, 'config.json') };
}

const running = async (agentId = 'pi-1', options: Parameters<typeof startAgent>[1] = {}) => {
  const a = await startAgent(agentId, options);
  await until(() => a.agent.state.active.includes('fan'), 'the fan on by its schedule');
  return a;
};

/** An agent the test speaks for: it gets its config and commands and says only what the test publishes. */
async function rawAgent(agentId: string): Promise<{ client: MqttClient; got: { topic: string; data: any }[] }> {
  const got: { topic: string; data: any }[] = [];
  const client = mqtt.connect(`mqtt://127.0.0.1:${hub.mqttPort}`, {
    clientId: agentId,
    username: agentId,
    password: hub.store.issueAgentToken(agentId),
    reconnectPeriod: 0,
  });
  open.push({ stop: () => client.endAsync(true) });
  client.on('message', (topic, payload) => got.push({ topic, data: JSON.parse(payload.toString()) }));
  await new Promise<void>((resolve, reject) => client.once('connect', () => resolve()).once('error', reject));
  await client.subscribeAsync([topics.config(agentId), topics.commands(agentId)], { qos: 1 });
  return { client, got };
}
const status = (client: MqttClient, agentId: string, hash: string | null, active: string[] = []) =>
  client.publishAsync(
    topics.status(agentId),
    JSON.stringify({
      state: 'online',
      protocol: 7,
      version: 'test',
      configHash: hash,
      mode: 'normal',
      active,
      at: Date.now(),
    }),
    { qos: 1 },
  );
const lastConfig = (r: { got: { topic: string; data: any }[] }, agentId: string) =>
  r.got.filter((g) => g.topic === topics.config(agentId)).at(-1)?.data;

const giveTentTo = async (agentId: string | null) =>
  assert.equal((await api('PUT', '/api/rooms/grow-1', { ...hub.store.getRoom('grow-1'), agentId })).status, 200);
const warning = (agentId = 'pi-1') => hub.alerts.forClient().find((a) => a.key === `agent:${agentId}`)?.text?.code;

test('an agent that loses its tent switches everything off, forgets its settings and confirms, also after a restart', async () => {
  const { agent, token, saved } = await running();
  assert.ok(existsSync(saved));
  await giveTentTo(null);

  await until(() => agent.state.active.length === 0, 'everything off');
  await until(() => hub.agents.view('pi-1').configCurrent, 'the agent confirmed');
  assert.equal(agent.state.config, null);
  assert.equal(existsSync(saved), false);
  await agent.tick();
  assert.deepEqual(agent.state.active, []);
  assert.equal(warning(), undefined);
  assert.equal(
    (await agent.execute({ id: 'x', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' })).ok,
    false,
  );

  await agent.stop();
  const again = await startAgent('pi-1', { token });
  await until(() => hub.agents.view('pi-1').configCurrent, 'the restarted agent confirmed');
  await again.agent.tick();
  assert.deepEqual(again.agent.state.active, []);

  await giveTentTo('pi-1');
  await until(() => again.agent.state.active.includes('fan'), 'the tent given back runs again');
});

test('an agent offline when its tent moves: a warning until it is back, told, off and confirmed', async () => {
  const { agent, token } = await running();
  await agent.stop();
  await giveTentTo('pi-2');
  assert.equal(warning(), 'alert.agentMayRun');

  const back = await startAgent('pi-1', { token });
  await until(() => hub.agents.view('pi-1').configCurrent, 'the agent confirmed');
  await until(() => warning() === undefined, 'the warning cleared');
  assert.deepEqual(back.agent.state.active, []);
  assert.equal(back.agent.state.config, null);
});

test('the owner can dismiss the warning about an agent that will not come back; it does not return', async () => {
  const { agent } = await running();
  await agent.stop();
  await giveTentTo(null);
  assert.equal(warning(), 'alert.agentMayRun');
  assert.equal((await api('DELETE', '/api/agents/pi-1/warning')).status, 204);
  assert.equal(warning(), undefined);
  hub.agents.publishAllConfigs();
  assert.equal(warning(), undefined);
  assert.equal((await api('DELETE', '/api/agents/pi-1/warning')).status, 404);
});

test('an agent that never connected leaves no warning when its tent moves', async () => {
  await giveTentTo('pi-2');
  assert.equal(warning(), undefined);
});

test('deleting a connected agent switches it off first; deleting an offline one warns', async () => {
  const { agent } = await running();
  assert.equal((await api('DELETE', '/api/agents/pi-1')).status, 204);
  assert.deepEqual(agent.state.active, []);
  assert.equal(agent.state.config, null);
  assert.equal(hub.store.releasedTents('pi-1').length, 0);

  await giveTentTo('pi-3');
  const other = await running('pi-3');
  await other.agent.stop();
  assert.equal((await api('DELETE', '/api/agents/pi-3')).status, 204);
  assert.equal(warning('pi-3'), 'alert.agentMayRun');
});

test('deleting a tent: its agent switches everything off', async () => {
  const { agent } = await running();
  assert.equal((await api('DELETE', '/api/rooms/grow-1')).status, 204);
  await until(() => hub.agents.view('pi-1').configCurrent, 'the agent confirmed');
  assert.deepEqual(agent.state.active, []);
});

test('an output that will not switch off is not confirmed as off until it is', async () => {
  let broken = false;
  class Sticky extends MockDrivers {
    override async actuator(a: Actuator): Promise<ActuatorDriver> {
      const d = await super.actuator(a);
      if (a.id !== 'fan') return d;
      const set = d.set.bind(d);
      d.set = async (on) => {
        if (broken && !on) throw new Error('the relay does not answer');
        return set(on);
      };
      return d;
    }
  }
  const { agent } = await running('pi-1', { drivers: new Sticky() });
  broken = true;
  await giveTentTo(null);
  await until(() => agent.state.config === null, 'the agent told');
  await new Promise((r) => setTimeout(r, 1500));
  assert.deepEqual(agent.state.active, ['fan']);
  assert.equal(hub.store.releasedTents('pi-1').length, 1);
  broken = false;
  await until(() => hub.store.releasedTents('pi-1').length === 0, 'confirmed once the relay went off');
  assert.deepEqual(agent.state.active, []);
});

test('a refused key: the agent keeps running and trying for 10 minutes, then switches everything off', async () => {
  const { agent, clock, saved } = await running();
  hub.store.issueAgentToken('pi-1');
  hub.agents.disconnect('pi-1');
  await until(() => warning() === 'alert.agentRefused', 'the first refusal', 8000);
  await until(() => agent['refusedSince'] !== null, 'the agent took the refusal'); // before its clock moves
  clock.mono = 9 * MINUTE;
  await new Promise((r) => setTimeout(r, 6000)); // at least one more refusal
  assert.ok(agent.state.active.includes('fan'), 'still running');
  clock.mono = 10 * MINUTE;
  await until(() => agent.state.active.length === 0, 'everything off after 10 minutes', 8000);
  assert.equal(agent.state.config, null);
  assert.equal(existsSync(saved), false);
});

test('one good answer resets the 10 minutes', async () => {
  const { agent, clock } = await running();
  const key = () => hub.store.db.prepare("SELECT token_hash FROM agents WHERE id = 'pi-1'").get()!['token_hash']!;
  const good = key();
  hub.store.issueAgentToken('pi-1');
  const bad = key();
  const setKey = (k: typeof good) => hub.store.db.prepare("UPDATE agents SET token_hash = ? WHERE id = 'pi-1'").run(k);
  hub.agents.disconnect('pi-1');
  await until(() => warning() === 'alert.agentRefused', 'the first refusal', 8000);
  await until(() => agent['refusedSince'] !== null, 'the agent took the refusal'); // before its clock moves
  clock.mono = 9 * MINUTE;
  setKey(good);
  await until(() => agent.state.connected, 'connected again', 8000);
  await until(() => warning() === undefined, 'the refusal alert cleared');
  setKey(bad);
  hub.agents.disconnect('pi-1');
  clock.mono = 12 * MINUTE;
  await until(() => warning() === 'alert.agentRefused', 'refused again', 8000);
  assert.ok(agent.state.active.includes('fan'), 'still running');
});

test('an error in the hub, a web page, another refusal or no answer is never a refusal of the key', async () => {
  const { agent, token, clock } = await running();
  hub.store.checkAgentToken = () => {
    throw new Error('database is locked');
  };
  let failures = 0;
  hub.store.checkAgentToken = new Proxy(hub.store.checkAgentToken, {
    apply: (f, self, args) => (failures++, Reflect.apply(f, self, args)),
  });
  hub.agents.disconnect('pi-1');
  await until(() => failures >= 1, 'a first failed answer', 8000);
  clock.mono += 60 * MINUTE;
  await until(() => failures >= 2, 'the agent trying again', 8000);
  assert.ok(agent.state.active.includes('fan'), 'still running');
  await agent.stop();

  // What stands where the hub was: a portal's page, a broker that refuses for its own reason, a closed door.
  const answers = [
    'HTTP/1.1 401 Unauthorized\r\ncontent-type: text/html\r\n\r\n<h1>Log in</h1>',
    Buffer.from([0x20, 0x02, 0x00, 0x05]), // CONNACK, not authorized
    Buffer.from([0x20, 0x02, 0x00, 0x03]), // CONNACK, server unavailable
    '',
  ];
  let asked = 0;
  const server: Server = createServer((s) => {
    s.on('error', () => {});
    s.once('data', () => s.end(answers[asked++ % answers.length]));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  open.push({ stop: () => new Promise((r) => server.close(r)) });
  const alone = await running('pi-1', { token, clock, port: (server.address() as { port: number }).port });
  for (let n = 1; n <= answers.length; n++) {
    await until(() => asked >= n, `answer ${n}`, 8000);
    clock.mono += 60 * MINUTE;
  }
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(alone.agent.state.active.includes('fan'), 'still running');
});

test('an unknown agent that keeps asking raises an alert; one that asked once does not', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const ask = (agentId: string) =>
    assert.rejects(
      mqtt.connectAsync(`mqtt://127.0.0.1:${hub.mqttPort}`, {
        clientId: agentId,
        username: agentId,
        password: 'from-a-newer-database',
        reconnectPeriod: 0,
      }),
    );
  await ask('pi-lost');
  assert.equal(warning('pi-lost'), undefined);
  now += 31_000;
  await ask('pi-lost');
  assert.equal(warning('pi-lost'), 'alert.agentRefused');
  assert.equal(hub.alerts.forClient()[0]!.roomId, 'none'); // the alert contract: always set
  await ask('Not An Id');
  assert.equal(hub.alerts.forClient().length, 1);
});

test('Stop all reaches an agent without the tent that may still drive it, and names the one it could not reach', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  await giveTentTo('pi-2');
  const res = await api('POST', '/api/rooms/grow-1/stop');
  await until(
    () => old.got.some((g) => g.topic === topics.commands('pi-1') && g.data.kind === 'stop_all'),
    'the old agent got Stop all',
  );
  assert.equal(res.status, 409);
  assert.equal(res.json.text.code, 'refuse.stopNotReached');
  assert.match(res.json.text.params.missed, /pi-2/);

  // Once it has confirmed, it is no longer asked.
  await status(old.client, 'pi-1', configHash(AgentConfig.parse(lastConfig(old, 'pi-1'))));
  await until(() => hub.store.releasedTents('pi-1').length === 0, 'the old agent confirmed');
  assert.equal((await api('POST', '/api/rooms/grow-1/stop')).status, 503);
});

test('the new agent starts nothing until the connected old one confirms it is off', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['pump-grow']);
  const next = await startAgent('pi-2');
  await until(() => next.agent.state.connected, 'the new agent connected');
  await giveTentTo('pi-2');
  await until(() => lastConfig(old, 'pi-1')?.noTent === true, 'the old agent told');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(next.agent.state.config, null);
  const run = await api('POST', '/api/actuators/pump-grow/run', { durationMs: 200 });
  assert.equal(run.json.text?.code, 'refuse.handover');

  // It has the message, but a pump is still on: not off yet.
  const told = configHash(AgentConfig.parse(lastConfig(old, 'pi-1')));
  await status(old.client, 'pi-1', told, ['pump-grow']);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(next.agent.state.config, null);

  await status(old.client, 'pi-1', told);
  await until(() => next.agent.state.active.includes('fan'), 'the new agent runs the tent');
  assert.equal(warning(), undefined);
});

test('an old agent that does not confirm in 10 seconds is shown, and the owner can let the new one start', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  const next = await startAgent('pi-2');
  await until(() => next.agent.state.connected, 'the new agent connected');
  await giveTentTo('pi-2');
  assert.equal(warning(), undefined);
  await until(() => warning() === 'alert.agentHolds', 'the warning', 12_000);
  assert.equal(next.agent.state.config, null);
  assert.equal((await api('DELETE', '/api/agents/pi-1/warning')).status, 204);
  await until(() => next.agent.state.active.includes('fan'), 'the new agent runs the tent');
});

test('the old agent going away lets the new one start, with the warning', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  const next = await startAgent('pi-2');
  await until(() => next.agent.state.connected, 'the new agent connected');
  await giveTentTo('pi-2');
  await old.client.endAsync(true);
  await until(() => next.agent.state.active.includes('fan'), 'the new agent runs the tent');
  assert.equal(warning(), 'alert.agentMayRun');
});

test('an agent from before this change understands "no tent" as a config with nothing to run', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  await giveTentTo(null);
  await until(() => lastConfig(old, 'pi-1')?.noTent === true, 'the old agent told');
  const { noTent: _unknownToIt, ...config } = AgentConfig.parse(lastConfig(old, 'pi-1'));
  assert.deepEqual(
    [config.protocol, config.mode, config.probes, config.actuators, config.schedules, config.timers],
    [7, 'off', [], [], [], []],
  );
  await status(old.client, 'pi-1', configHash(config as AgentConfig));
  await until(() => hub.store.releasedTents('pi-1').length === 0, 'its answer counts as confirmed');
});

test('after a hub restart an old agent that comes back does not stop the new one that runs the tent', async () => {
  const { agent } = await running();
  await agent.stop();
  await giveTentTo('pi-2');
  const next = await running('pi-2');
  const port = hub.mqttPort;
  await hub.close();
  hub = await newHub(port);
  await until(() => next.agent.state.connected && hub.agents.isOnline('pi-2'), 'the new agent back', 8000);
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  hub.agents.publishAllConfigs();
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(next.agent.state.active.includes('fan'), 'still running');
  assert.equal(hub.agents.heldBy('grow-1'), null);
});

test('after a hub restart a new agent that had not started still waits for the connected old one', async () => {
  const old = await rawAgent('pi-1');
  await status(old.client, 'pi-1', 'old-settings', ['fan']);
  const next = await startAgent('pi-2');
  await until(() => next.agent.state.connected, 'the new agent connected');
  await giveTentTo('pi-2');
  await until(() => !!hub.store.listAgents().find((a) => a.id === 'pi-2')?.status?.configHash, 'the new agent told');
  await next.agent.stop();
  const port = hub.mqttPort;
  await hub.close();
  hub = await newHub(port);
  hub.store.db.prepare("UPDATE agents SET last_status = ? WHERE id = 'pi-2'").run(
    JSON.stringify({
      state: 'online',
      protocol: 7,
      version: 'test',
      configHash: configHash(noTentConfig('pi-2')),
      mode: 'off',
      active: [],
      at: Date.now(),
    }),
  );
  const back = await rawAgent('pi-1');
  await status(back.client, 'pi-1', 'old-settings', ['fan']);
  assert.equal(hub.agents.heldBy('grow-1'), 'pi-1');
  await status(back.client, 'pi-1', configHash(noTentConfig('pi-1')));
  await until(() => hub.agents.heldBy('grow-1') === null, 'the hold ended');
});

test('a refused-key alert does not outlive a hub restart, a warning about a lost tent does', async () => {
  const { agent } = await running();
  await agent.stop();
  await giveTentTo(null);
  await assert.rejects(
    mqtt.connectAsync(`mqtt://127.0.0.1:${hub.mqttPort}`, {
      clientId: 'pi-2',
      username: 'pi-2',
      password: 'wrong',
      reconnectPeriod: 0,
    }),
  );
  hub.store.issueAgentToken('pi-2');
  await assert.rejects(
    mqtt.connectAsync(`mqtt://127.0.0.1:${hub.mqttPort}`, {
      clientId: 'pi-2',
      username: 'pi-2',
      password: 'wrong',
      reconnectPeriod: 0,
    }),
  );
  assert.equal(warning('pi-2'), 'alert.agentRefused');
  await hub.close();
  hub = await newHub();
  assert.equal(warning('pi-2'), undefined);
  assert.equal(warning('pi-1'), 'alert.agentMayRun');
});

test('"no tent" that arrives while a config is still being applied wins: nothing on, nothing saved', async () => {
  let slow = false;
  let applying = false;
  class Slow extends MockDrivers {
    override async actuator(a: Actuator): Promise<ActuatorDriver> {
      if (slow) {
        applying = true;
        await new Promise((r) => setTimeout(r, 50));
      }
      return super.actuator(a);
    }
  }
  const { agent, saved } = await running('pi-1', { drivers: new Slow() });
  slow = true;
  assert.equal(
    (await api('PUT', '/api/actuators/fan', { ...hub.store.getActuator('fan'), maxRunMs: 5000 })).status,
    200,
  );
  await until(() => applying, 'the new config being applied');
  await giveTentTo(null);
  await until(() => hub.agents.view('pi-1').configCurrent, 'the agent confirmed');
  assert.equal(agent.state.config, null);
  assert.equal(existsSync(saved), false);
  await agent.tick();
  assert.deepEqual(agent.state.active, []);
});

test('a tent moved twice: the last agent waits for both earlier ones', async () => {
  const first = await rawAgent('pi-1');
  await status(first.client, 'pi-1', 'old-settings', ['fan']);
  const second = await rawAgent('pi-2');
  await giveTentTo('pi-2');
  await status(second.client, 'pi-2', 'old-settings', ['fan']);
  await giveTentTo('pi-3');
  const told = configHash(noTentConfig('pi-2'));
  await status(second.client, 'pi-2', told);
  await until(() => hub.store.releasedTents('pi-2').length === 0, 'the second confirmed');
  assert.equal(hub.agents.heldBy('grow-1'), 'pi-1');
  await status(first.client, 'pi-1', configHash(noTentConfig('pi-1')));
  await until(() => hub.agents.heldBy('grow-1') === null, 'both confirmed');
});
