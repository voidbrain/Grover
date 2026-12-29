import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, mock, test } from 'node:test';
import mqtt, { type MqttClient } from 'mqtt';
import { AgentCommand, topics } from '@grover/contracts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// B-045: a write that fails (a full disk, a locked database) while the hub handles what an agent sent must not end
// the hub: it logs the error, goes on, keeps Stop all working, and does not tell the agent that an event was stored
// when it was not.

let hub: RunningHub;
let token: string;
const dirs: string[] = [];
const dir = mkdtempSync(join(tmpdir(), 'grover-db-failure-'));
dirs.push(dir);
const clients: MqttClient[] = [];
const logged: string[] = [];
const realError = console.error;

async function until(check: () => boolean, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

/** pi-1 connected the way its agent does; it answers every command with an ok ack and keeps the configs it gets. */
async function connect(configs: string[] = []): Promise<MqttClient> {
  const client = await mqtt.connectAsync(`mqtt://127.0.0.1:${hub.mqttPort}`, {
    clientId: 'pi-1',
    username: 'pi-1',
    password: token,
    reconnectPeriod: 0,
  });
  clients.push(client);
  client.on('message', (topic, payload) => {
    if (topic === topics.config('pi-1')) configs.push(payload.toString());
    if (topic !== topics.commands('pi-1')) return;
    const cmd = AgentCommand.parse(JSON.parse(payload.toString()));
    void client.publishAsync(
      topics.acks('pi-1'),
      JSON.stringify({ id: cmd.id, ok: true, error: null, value: null, at: Date.now() }),
      { qos: 1 },
    );
  });
  await client.subscribeAsync([topics.config('pi-1'), topics.commands('pi-1')], { qos: 1 });
  return client;
}

const status = () => ({
  state: 'online',
  protocol: 7,
  version: 'test',
  configHash: null,
  mode: null,
  active: [],
  feed: null,
  queued: 0,
  at: Date.now(),
});
const fanOn = (at: number) => ({
  type: 'actuation',
  seq: 1,
  actuation: { actuatorId: 'fan', state: 'on', at, ranMs: null, source: 'manual', commandId: null },
});

/** The database refuses every write the hub makes while handling an agent, and still answers reads. */
function breakWrites(): void {
  for (const [table, on] of [
    ['agents', 'UPDATE'],
    ['actuations', 'INSERT'],
    ['faults', 'INSERT'],
  ] as const)
    hub.store.db.exec(
      `CREATE TRIGGER broken_${table} BEFORE ${on} ON ${table} BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END`,
    );
}
/** The database is locked: the list of agents cannot be read. */
function lockReads(): void {
  Object.assign(hub.store, {
    listAgents: () => {
      throw new Error('database is locked');
    },
  });
}
function mendWrites(): void {
  for (const table of ['agents', 'actuations', 'faults']) hub.store.db.exec(`DROP TRIGGER IF EXISTS broken_${table}`);
}

const storedAt = () => hub.store.listAgents().find((a) => a.id === 'pi-1')?.status?.at ?? null;

before(async () => {
  hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 3000,
    }),
  );
  seedDemo(hub.store, 'pi-1');
  token = hub.store.issueAgentToken('pi-1');
  console.error = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
});

afterEach(() => {
  mendWrites();
  delete (hub.store as { listAgents?: unknown }).listAgents;
  mock.timers.reset();
});

after(async () => {
  console.error = realError;
  for (const c of clients) if (c.connected) await c.endAsync(true);
  await hub.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

test(
  'with the database refusing writes, a status, an event, a connect and Stop all leave the hub up (B-045)',
  { timeout: 20_000 },
  async () => {
    const first = await connect();
    await until(() => hub.agents.isOnline('pi-1'), 'pi-1 online');
    breakWrites();

    // A status that cannot be stored: logged, and the hub carries on.
    await first.publishAsync(topics.status('pi-1'), JSON.stringify(status()), { qos: 1 });
    await until(() => logged.some((l) => l.includes('database or disk is full')), 'the failed write logged');
    assert.equal(hub.agents.isOnline('pi-1'), true);

    // Stop all still reaches the connected agent.
    const stop = await hub.commands.stopAll('grow-1', 'manual');
    assert.equal(stop.ok, true);

    // An event that could not be stored is not confirmed: the agent keeps it and sends it again.
    const at = Date.now();
    const sent = await Promise.race([
      first.publishAsync(topics.events('pi-1'), JSON.stringify(fanOn(at)), { qos: 1 }).then(
        () => 'confirmed',
        () => 'refused',
      ),
      new Promise((r) => setTimeout(() => r('unanswered'), 2000)),
    ]);
    assert.notEqual(sent, 'confirmed');
    assert.equal(hub.store.actuatorOn('fan'), false);

    // It connects again while the database still refuses: it gets its config all the same.
    const configs: string[] = [];
    const second = await connect(configs);
    await until(() => configs.length > 0, 'the config sent to the agent that reconnected');

    // The database answers again: the next status is stored, and the event it sent again is stored and confirmed.
    mendWrites();
    const next = status();
    await second.publishAsync(topics.status('pi-1'), JSON.stringify(next), { qos: 1 });
    await until(() => storedAt() === next.at, 'the next status stored');
    await second.publishAsync(topics.events('pi-1'), JSON.stringify(fanOn(at)), { qos: 1 });
    await until(() => hub.store.actuatorOn('fan'), 'the event stored');
  },
);

test('a disconnect while the hub cannot read its agents leaves the hub up (B-045)', { timeout: 20_000 }, async () => {
  const client = await connect();
  await until(() => hub.agents.isOnline('pi-1'), 'pi-1 online');
  lockReads();
  await client.endAsync(true);
  await until(() => !hub.agents.isOnline('pi-1'), 'pi-1 gone');
  await until(() => logged.some((l) => l.includes('database is locked')), 'the failure logged');
});

test('a timer that cannot read the database leaves the hub up (B-045)', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  // An agent with no tent whose loss the hub has no record of: after a while it is told "no tent" and the owner warned.
  (hub.agents as unknown as { startWait(agentId: string): void }).startWait('pi-orphan');
  lockReads();
  mock.timers.tick(10 * 60_000);
  assert.ok(logged.some((l) => l.includes('database is locked')));
});
