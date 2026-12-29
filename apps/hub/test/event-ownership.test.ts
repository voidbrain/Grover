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

// B-036 (threat map ASI07): the broker keeps each agent on its own topics, and the hub also checks the ids inside an
// event: an agent may report only on probes, actuators and feeds of its own rooms. No agent program runs here, so
// nothing else writes readings, actuations or feeds while the test publishes raw events over MQTT.

let hub: RunningHub;
const dirs: string[] = [];
const dir = mkdtempSync(join(tmpdir(), 'grover-event-ownership-'));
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

test("an agent's events about another agent's probes, actuators and feeds, or unknown ids, are dropped as faults (B-036, threat map ASI07)", async () => {
  const probe = hub.store.listProbes('grow-1').find((p) => !hub.store.needsCalibration(p) && !p.calibration)!;
  const actuator = hub.store.listActuators('grow-1')[0]!;
  const pot = hub.store.listPots('grow-1')[0]!;
  const t = Date.now() - 60_000;
  hub.store.addFeed({
    feedId: 'feed-b036',
    roomId: 'grow-1',
    potId: pot.id,
    source: 'manual',
    state: 'planned',
    message: 'planned',
    requestedAt: t,
    finishedAt: null,
    batchLiters: null,
    ml: null,
    ecBefore: null,
    phBefore: null,
    ecAfter: null,
    phAfter: null,
    potLitersBefore: null,
    expectedEc: null,
    expectedPh: null,
  });

  await publishAs('pi-2', [
    { type: 'reading', seq: 1, reading: { probeId: probe.id, value: 21.5, at: t + 1 }, calibratedAt: null },
    { type: 'reading', seq: 2, reading: { probeId: 'no-such-probe', value: 1, at: t + 2 }, calibratedAt: null },
    {
      type: 'actuation',
      seq: 3,
      actuation: { actuatorId: actuator.id, state: 'on', at: t + 3, ranMs: null, source: 'manual', commandId: null },
    },
    {
      type: 'actuation',
      seq: 4,
      actuation: {
        actuatorId: 'no-such-actuator',
        state: 'on',
        at: t + 4,
        ranMs: null,
        source: 'manual',
        commandId: null,
      },
    },
    { type: 'feed', seq: 5, at: t + 5, feedId: 'feed-b036', potId: pot.id, state: 'aborted', message: 'forged' },
  ]);
  await until(() => hub.store.faults(t).filter((f) => f.agentId === 'pi-2').length === 5, 'five faults for pi-2');

  assert.deepEqual(hub.store.readings(probe.id, t), [], "no reading stored for pi-1's probe");
  assert.deepEqual(hub.store.readings('no-such-probe', t), [], 'no reading stored for an unknown probe');
  assert.deepEqual(hub.store.actuations(t, actuator.id), [], "no actuation stored for pi-1's actuator");
  assert.deepEqual(hub.store.actuations(t, 'no-such-actuator'), [], 'no actuation stored for an unknown actuator');
  assert.equal(hub.store.getFeed('feed-b036')?.state, 'planned', "pi-1's feed is unchanged");

  // The owning agent's own events still go through.
  await publishAs('pi-1', [
    { type: 'reading', seq: 1, reading: { probeId: probe.id, value: 22, at: t + 6 }, calibratedAt: null },
    {
      type: 'actuation',
      seq: 2,
      actuation: { actuatorId: actuator.id, state: 'off', at: t + 7, ranMs: null, source: 'manual', commandId: null },
    },
    { type: 'feed', seq: 3, at: t + 8, feedId: 'feed-b036', potId: pot.id, state: 'aborted', message: 'stopped' },
  ]);
  await until(() => hub.store.getFeed('feed-b036')?.state === 'aborted', "pi-1's feed event applied");
  assert.deepEqual(
    hub.store.readings(probe.id, t).map((r) => r.value),
    [22],
  );
  assert.deepEqual(
    hub.store.actuations(t, actuator.id).map((a) => a.state),
    ['off'],
  );
});
