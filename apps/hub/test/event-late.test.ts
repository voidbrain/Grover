import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import mqtt from 'mqtt';
import { topics, type Actuator } from '@grover/contracts';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { LATE_EVENT_MS } from '../src/store.ts';

// B-042: an actuator can be deleted or moved while it is on. The agent's "off" then reaches the hub when the actuator
// is no longer in its room: the hub stores it when it closes an "on" it stored from that agent, and logs any other late
// event as late, not as a foreign one (event-ownership.test.ts).

let hub: RunningHub;
let fan1: Actuator;
const dirs: string[] = [];
const dir = mkdtempSync(join(tmpdir(), 'grover-event-late-'));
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

/** How far ahead of the hub's clock a late off may be dated: the rule in docs/DESIGN.md. */
const CLOCK_AHEAD_MS = 5000;

const actuation = (actuatorId: string, state: 'on' | 'off', at: number, ranMs: number | null = null) => ({
  type: 'actuation',
  seq: 1,
  actuation: { actuatorId, state, at, ranMs, source: 'manual', commandId: null },
});
const states = (actuatorId: string) => hub.store.actuations(0, actuatorId).map((a) => a.state);
const faultsAbout = (subject: string) => hub.store.faults(0).filter((f) => f.subject === subject);

/** A tent of its own agent with one fan and one probe, copied from the demo's. */
function addTent(roomId: string, agentId: string | null): { fan: string; probe: string } {
  const room = hub.store.getRoom('grow-1');
  hub.store.putRoom({ ...room, id: roomId, name: roomId, agentId, lightPlantId: null });
  const probe = hub.store.listProbes('grow-1').find((p) => !hub.store.needsCalibration(p) && !p.calibration)!;
  hub.store.putActuator({ ...fan1, id: `${roomId}-fan`, roomId, potId: null });
  hub.store.putProbe({ ...probe, id: `${roomId}-probe`, roomId, potId: null });
  return { fan: `${roomId}-fan`, probe: `${roomId}-probe` };
}

/** The tent's agent reports its fan on, and the hub stores it while the fan is still the agent's. */
async function fanOn(agentId: string, fan: string, at: number): Promise<void> {
  await publishAs(agentId, [actuation(fan, 'on', at)]);
  await until(() => hub.store.actuatorOn(fan), `${fan} stored on`);
}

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
  fan1 = hub.store.getActuator('fan');
});

after(async () => {
  await hub.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

test('an actuator deleted while on: the off its agent then reports is stored, with no fault (B-042)', async () => {
  const agent = new Agent(
    {
      agentId: 'pi-1',
      token: hub.store.issueAgentToken('pi-1'),
      hubUrl: `mqtt://127.0.0.1:${hub.mqttPort}`,
      stateDir: join(dir, 'agent'),
      drivers: 'mock',
      version: 'test',
    },
    new MockDrivers(),
  );
  await agent.start();
  try {
    await until(() => hub.agents.view('pi-1').configCurrent, 'agent online with current config');
    const auth = { authorization: `Bearer ${hub.store.issueApiToken('test', 'full')}` };
    const base = `http://127.0.0.1:${hub.httpPort}/api/actuators/fan`;
    const on = await fetch(`${base}/switch`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ on: true }),
    });
    assert.equal(on.status, 200);
    await until(() => hub.store.actuatorOn('fan'), 'the fan stored on');

    assert.equal((await fetch(base, { method: 'DELETE', headers: auth })).status, 204);
    await until(() => hub.agents.view('pi-1').configCurrent, 'the agent on the config without the fan');
    await until(() => !hub.store.actuatorOn('fan'), "the fan's off stored");
    assert.deepEqual(faultsAbout('actuator fan'), []);
  } finally {
    await agent.stop();
  }
});

test("an actuator moved to another agent's tent: the off from before the move is stored once, with no fault (B-042)", async () => {
  const { fan } = addTent('late-a', 'pi-a');
  addTent('late-b', 'pi-b');
  const t = Date.now() - 1000;
  await fanOn('pi-a', fan, t);
  hub.store.putActuator({ ...hub.store.getActuator(fan), roomId: 'late-b' });

  // Twice: the agent replays an event whose delivery it could not confirm.
  await publishAs('pi-a', [actuation(fan, 'off', t + 500), actuation(fan, 'off', t + 500)]);
  await until(() => !hub.store.actuatorOn(fan), "the fan's off stored");
  // Published after both offs, so they were handled once its fault is there.
  await publishAs('pi-a', [actuation('no-such-fan', 'off', t)]);
  await until(() => faultsAbout('actuator no-such-fan').length === 1, 'the marker event handled');
  assert.deepEqual(states(fan), ['off', 'on']);
  assert.deepEqual(faultsAbout(`actuator ${fan}`), []);
});

test('any other late event is dropped and logged as late, not as foreign (B-042)', async () => {
  const { fan, probe } = addTent('late-c', 'pi-c');
  const t = Date.now() - 60_000;
  await fanOn('pi-c', fan, t);
  await publishAs('pi-c', [actuation(fan, 'off', t + 1000)]);
  await until(() => !hub.store.actuatorOn(fan), "the fan's off stored");
  hub.store.putRoom({ ...hub.store.getRoom('late-c'), agentId: null });

  // All dated before the tent lost its agent: the agent's word on the time is not enough.
  await publishAs('pi-c', [
    actuation(fan, 'on', t + 2000),
    actuation(fan, 'off', t + 3000), // closes no stored on
    { type: 'reading', seq: 1, reading: { probeId: probe, value: 20, at: t + 4000 }, calibratedAt: null },
  ]);
  await until(() => faultsAbout(`probe ${probe}`).length === 1, 'the late reading logged');
  assert.deepEqual(states(fan), ['off', 'on']);
  assert.deepEqual(hub.store.readings(probe, 0), []);
  const late = [...faultsAbout(`actuator ${fan}`), ...faultsAbout(`probe ${probe}`)];
  assert.equal(late.length, 3);
  for (const f of late) assert.match(f.message, /^late (actuation|reading) event dropped: /);
});

test("a former owner's off closes neither its successor's on nor one before its own on (B-042)", async () => {
  const { fan } = addTent('late-d', 'pi-d');
  addTent('late-e', 'pi-e');
  const t = Date.now() - 60_000;
  await fanOn('pi-d', fan, t);
  hub.store.putActuator({ ...hub.store.getActuator(fan), roomId: 'late-e' });

  await publishAs('pi-d', [actuation(fan, 'off', t - 1)]);
  await until(() => faultsAbout(`actuator ${fan}`).length === 1, 'the off before the on logged');
  await publishAs('pi-e', [actuation(fan, 'on', t + 10_000)]);
  await until(() => states(fan).length === 2, "the new owner's on stored");
  await publishAs('pi-d', [actuation(fan, 'off', t + 20_000)]);
  await until(() => faultsAbout(`actuator ${fan}`).length === 2, "the former owner's off logged");
  assert.equal(hub.store.actuatorOn(fan), true);
  assert.deepEqual(states(fan), ['on', 'on']);
});

test('a late off counts for ten minutes after the hub recorded the end, by the hub clock and by its own time (B-042)', async () => {
  const end = (id: string, at: number) =>
    hub.store.db.prepare("UPDATE past_ownership SET ended_at = ? WHERE kind = 'actuators' AND id = ?").run(at, id);
  const { fan: old } = addTent('late-f', 'pi-f');
  const { fan: ahead } = addTent('late-g', 'pi-g');
  const t = Date.now() - 3_600_000;
  await fanOn('pi-f', old, t);
  await fanOn('pi-g', ahead, t);
  hub.store.deleteEntity('actuators', old);
  hub.store.deleteEntity('actuators', ahead);
  end(old, Date.now() - LATE_EVENT_MS - 1000);

  await publishAs('pi-f', [actuation(old, 'off', t + 1000)]); // dated back into its time, but it came too late
  await publishAs('pi-g', [actuation(ahead, 'off', Date.now() + LATE_EVENT_MS + 60_000)]);
  await until(() => faultsAbout(`actuator ${ahead}`).length === 1, 'the off dated ahead logged');
  assert.equal(faultsAbout(`actuator ${old}`).length, 1);
  assert.deepEqual([states(old), states(ahead)], [['on'], ['on']]);

  end(old, Date.now() - LATE_EVENT_MS + 60_000);
  await publishAs('pi-f', [actuation(old, 'off', t + 2000)]);
  await until(() => !hub.store.actuatorOn(old), 'the off inside the ten minutes stored');
});

test('every way an agent stops having a probe or actuator is recorded, for the agent that had it (B-042)', async () => {
  const s = hub.store;
  const ended = (agentId: string, t: { fan: string; probe: string }) => [
    s.ownershipEnded(agentId, 'actuators', t.fan) !== null,
    s.ownershipEnded(agentId, 'probes', t.probe) !== null,
  ];
  const kept = addTent('own-kept', 'pi-kept');
  s.putRoom({ ...s.getRoom('own-kept'), name: 'Renamed' });
  s.putActuator({ ...s.getActuator(kept.fan), name: 'Renamed' });
  assert.deepEqual(ended('pi-kept', kept), [false, false], 'a save that moves nothing ends nothing');

  const room = addTent('own-room', 'pi-room');
  s.deleteEntity('rooms', 'own-room');
  assert.deepEqual(ended('pi-room', room), [true, true], 'its tent deleted');

  const agent = addTent('own-agent', 'pi-agent');
  s.issueAgentToken('pi-agent');
  s.deleteAgent('pi-agent');
  assert.deepEqual(ended('pi-agent', agent), [true, true], 'the agent deleted');

  const swap = addTent('own-swap', 'pi-swap');
  s.putRoom({ ...s.getRoom('own-swap'), agentId: 'pi-next' });
  assert.deepEqual(ended('pi-swap', swap), [true, true], 'its tent given to another agent');
  assert.deepEqual(ended('pi-next', swap), [false, false]);

  const gone = addTent('own-gone', 'pi-gone');
  s.putProbe({ ...s.getProbe(gone.probe), roomId: 'own-kept' });
  s.deleteEntity('actuators', gone.fan);
  assert.deepEqual(ended('pi-gone', gone), [true, true], 'probe moved, actuator deleted');

  const pot = addTent('own-pot', 'pi-pot');
  s.putPot({ ...s.listPots('grow-1')[0]!, id: 'own-pot-1', roomId: 'own-pot' });
  s.putActuator({ ...s.getActuator(pot.fan), potId: 'own-pot-1' });
  s.putProbe({ ...s.getProbe(pot.probe), potId: 'own-pot-1' });
  s.deleteEntity('pots', 'own-pot-1');
  assert.deepEqual(ended('pi-pot', pot), [true, true], 'its pot deleted');
});

test('a feed event of an agent that lost the tent is logged as late and changes nothing (B-042)', async () => {
  addTent('late-h', 'pi-h');
  hub.store.addFeed({
    feedId: 'feed-b042',
    roomId: 'late-h',
    potId: 'pot-x',
    source: 'manual',
    state: 'planned',
    message: 'planned',
    requestedAt: Date.now(),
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
  hub.store.putRoom({ ...hub.store.getRoom('late-h'), agentId: null });
  await publishAs('pi-h', [
    { type: 'feed', seq: 1, at: Date.now(), feedId: 'feed-b042', potId: 'pot-x', state: 'done', message: 'done' },
  ]);
  await until(() => faultsAbout('feed feed-b042').length === 1, 'the late feed event logged');
  assert.match(faultsAbout('feed feed-b042')[0]!.message, /^late feed event dropped: /);
  assert.equal(hub.store.getFeed('feed-b042')?.state, 'planned');
});

test("a late off dated ahead of the hub's clock is refused, so it cannot hide the new owner's on (B-042, review of #210)", async () => {
  const { fan } = addTent('late-i', 'pi-i');
  addTent('late-j', 'pi-j');
  await fanOn('pi-i', fan, Date.now() - 60_000);
  hub.store.putActuator({ ...hub.store.getActuator(fan), roomId: 'late-j' });

  await publishAs('pi-i', [actuation(fan, 'off', Date.now() + LATE_EVENT_MS / 2)]);
  await publishAs('pi-j', [actuation(fan, 'on', Date.now())]);
  await until(() => states(fan).filter((x) => x === 'on').length === 2, "the new owner's on stored");
  assert.equal(hub.store.actuatorOn(fan), true);
  assert.equal(faultsAbout(`actuator ${fan}`).length, 1);
});

test("a late on is refused while the agent's own on is still open; its off still counts (B-042, review of #210)", async () => {
  const { fan } = addTent('late-k', 'pi-k');
  const t = Date.now() - 60_000;
  await fanOn('pi-k', fan, t);
  hub.store.putRoom({ ...hub.store.getRoom('late-k'), agentId: null });

  await publishAs('pi-k', [actuation(fan, 'on', t + 1000), actuation(fan, 'off', t + 2000)]);
  await until(() => !hub.store.actuatorOn(fan), "the fan's off stored");
  assert.deepEqual(states(fan), ['off', 'on']);
  assert.match(faultsAbout(`actuator ${fan}`)[0]!.message, /^late actuation event dropped: /);
});

test('a late off that says it ran longer than since its on is refused (B-042, review of #210)', async () => {
  const { fan } = addTent('late-l', 'pi-l');
  const t = Date.now() - 60_000;
  await fanOn('pi-l', fan, t);
  hub.store.deleteEntity('actuators', fan);

  await publishAs('pi-l', [actuation(fan, 'off', t + 5000, 5001), actuation(fan, 'off', t + 6000, 6000)]);
  await until(() => !hub.store.actuatorOn(fan), "the fan's off stored");
  assert.deepEqual(
    hub.store.actuations(0, fan).map((a) => a.ranMs),
    [6000, null],
  );
  assert.equal(faultsAbout(`actuator ${fan}`).length, 1);
});

test('an actuation stored before migration 16 and replayed after a move is not logged as late (B-042, review of #210)', async () => {
  const { fan } = addTent('late-m', 'pi-m');
  const t = Date.now() - 60_000;
  await fanOn('pi-m', fan, t);
  hub.store.db.prepare('UPDATE actuations SET agent_id = NULL WHERE actuator_id = ?').run(fan);
  hub.store.deleteEntity('actuators', fan);

  await publishAs('pi-m', [actuation(fan, 'on', t), actuation('no-such-fan-m', 'off', t)]);
  await until(() => faultsAbout('actuator no-such-fan-m').length === 1, 'the marker event handled');
  assert.deepEqual(faultsAbout(`actuator ${fan}`), []);
});

test("a late off a little ahead of the hub's clock is kept, one further ahead is refused (B-042, second review of #210)", async () => {
  const { fan: near } = addTent('late-n', 'pi-n');
  const { fan: far } = addTent('late-o', 'pi-o');
  addTent('late-p', 'pi-p');
  for (const [agentId, fan] of [
    ['pi-n', near],
    ['pi-o', far],
  ] as const) {
    await fanOn(agentId, fan, Date.now() - 60_000);
    hub.store.putActuator({ ...hub.store.getActuator(fan), roomId: 'late-p' });
  }

  await publishAs('pi-o', [actuation(far, 'off', Date.now() + CLOCK_AHEAD_MS + 5000)]);
  await publishAs('pi-n', [actuation(near, 'off', Date.now() + CLOCK_AHEAD_MS - 1000)]);
  await until(() => !hub.store.actuatorOn(near), 'the off a little ahead stored');
  assert.deepEqual(faultsAbout(`actuator ${near}`), []);
  assert.equal(hub.store.actuatorOn(far), true);
  assert.match(faultsAbout(`actuator ${far}`)[0]!.message, /^late actuation event dropped: /);
});
