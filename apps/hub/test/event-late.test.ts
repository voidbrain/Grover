import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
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

// B-042: an actuator can be deleted or moved while it is on. The agent's "off" then reaches the hub when the actuator
// is no longer in its room: the hub stores it when it closes an "on" it stored from that agent, and logs any other late
// event as late, not as a foreign one (event-ownership.test.ts).

let hub: RunningHub;
let fan1: Actuator;
const dir = mkdtempSync(join(tmpdir(), 'grover-event-late-'));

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

const actuation = (actuatorId: string, state: 'on' | 'off', at: number) => ({
  type: 'actuation',
  seq: 1,
  actuation: { actuatorId, state, at, ranMs: null, source: 'manual', commandId: null },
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
