import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import mqtt from 'mqtt';
import { topics } from '@grover/contracts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// B-044: every event the hub drops (its id is not of the agent's rooms) became a fault of its own, so an agent that
// kept reading a probe it no longer has, or a misbehaving one, pushed real faults out of GET /api/faults. Dropped
// events of one agent about one subject now add a bounded number of faults; the agent's own faults are not limited.

let hub: RunningHub;
const dirs: string[] = [];
const dir = mkdtempSync(join(tmpdir(), 'grover-event-drop-flood-'));
dirs.push(dir);

async function until(check: () => boolean, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

async function publishAs(agentId: string, events: unknown[]): Promise<void> {
  const client = await mqtt.connectAsync(`mqtt://127.0.0.1:${hub.mqttPort}`, {
    clientId: agentId,
    username: agentId,
    password: hub.store.issueAgentToken(agentId),
    reconnectPeriod: 0,
  });
  for (const ev of events) await client.publishAsync(topics.events(agentId), JSON.stringify(ev), { qos: 1 });
  await client.endAsync();
}

before(async () => {
  hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
    }),
  );
  seedDemo(hub.store, 'pi-1');
});

after(async () => {
  await hub.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

test('repeated dropped events about one subject add a bounded number of faults; real and own faults stay (B-044)', async () => {
  const probe = hub.store.listProbes('grow-1')[0]!;
  const t = Date.now() - 600_000;
  hub.store.addFault('pi-1', t - 1000, 'pump', 'a real fault from before');

  const readings = Array.from({ length: 300 }, (_, i) => ({
    type: 'reading',
    seq: i + 1,
    reading: { probeId: probe.id, value: 21.5, at: t + i },
    calibratedAt: null,
  }));
  // A marker after them, about another subject: when it is logged, the 300 before it were handled.
  const marker = {
    type: 'reading',
    seq: 301,
    reading: { probeId: 'no-such-probe', value: 1, at: t + 301 },
    calibratedAt: null,
  };
  await publishAs('pi-2', [...readings, marker]);
  await until(() => hub.store.faults(t - 2000).some((f) => f.subject === 'probe no-such-probe'), 'the marker fault');

  const dropped = hub.store.faults(t - 2000).filter((f) => f.agentId === 'pi-2' && f.subject === `probe ${probe.id}`);
  assert.ok(dropped.length >= 1, 'the first dropped event is still logged');
  assert.ok(dropped.length <= 3, `a bounded number of faults, not ${dropped.length}`);
  assert.match(dropped[dropped.length - 1]!.message, /dropped: not in a room of this agent/);
  assert.ok(
    hub.store.faults(t - 2000).some((f) => f.agentId === 'pi-1' && f.message === 'a real fault from before'),
    'the earlier real fault is still listed',
  );

  // The agent's own reported faults are not limited.
  const own = Array.from({ length: 5 }, (_, i) => ({
    type: 'fault',
    seq: i + 1,
    at: t + 1000 + i,
    subject: 'pump',
    message: `own fault ${i}`,
  }));
  await publishAs('pi-1', own);
  await until(
    () => hub.store.faults(t).filter((f) => f.message.startsWith('own fault')).length === 5,
    'five own faults',
  );
});

// With B-045 an event whose fault cannot be written is not confirmed and comes again. Those tries, and a copy of a drop
// already logged, are no logged faults: they must not use up the number, or the drop would never be told.
test('a dropped event the database refuses, or one sent twice, does not count as logged (B-044)', async () => {
  const at = Date.now() - 300_000;
  const drop = (seq: number, probeId: string, ms = 0) => ({
    type: 'reading',
    seq,
    reading: { probeId, value: 1, at: at + ms },
    calibratedAt: null,
  });
  const logged = (probeId: string) =>
    hub.store.faults(at - 1000).filter((f) => f.subject === `probe ${probeId}`).length;

  hub.store.db.exec(
    `CREATE TRIGGER broken_faults BEFORE INSERT ON faults BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END`,
  );
  const realError = console.error;
  console.error = () => {};
  try {
    for (let i = 0; i < 4; i++) {
      await Promise.race([
        publishAs('pi-2', [drop(400, 'gone-probe')]).catch(() => {}),
        new Promise((r) => setTimeout(r, 500)),
      ]);
    }
  } finally {
    console.error = realError;
    hub.store.db.exec('DROP TRIGGER broken_faults');
  }
  assert.equal(logged('gone-probe'), 0);
  await publishAs('pi-2', [drop(400, 'gone-probe')]);
  await until(() => logged('gone-probe') === 1, 'the drop logged once the database answers');

  await publishAs('pi-2', [
    ...Array.from({ length: 5 }, (_, i) => drop(500 + i, 'twice-probe')),
    drop(510, 'twice-probe', 1),
    drop(511, 'twice-probe', 2),
    drop(512, 'twice-probe', 3),
  ]);
  await until(() => logged('twice-probe') >= 3, 'three different drops logged');
  assert.equal(logged('twice-probe'), 3);
});
