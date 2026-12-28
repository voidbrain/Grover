import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AgentConfig, PROTOCOL_VERSION, type Actuator, type Probe } from '@grover/contracts';
import { Agent } from '../src/agent.ts';
import { MockDrivers } from '../src/drivers/mock.ts';
import { Outbox } from '../src/outbox.ts';

// Agent paths no other test ran: a timed run of a switch, a scheduled probe read that fails, a probe read command
// that fails. Each agent has a cached config and no hub (MQTT to a closed port).

const mock = { driver: 'mock' as const };
const switchOf = (id: string, kind: Actuator['kind']): Actuator => ({
  id,
  roomId: 'r',
  potId: null,
  kind,
  name: id,
  enabled: true,
  binding: mock,
  maxRunMs: 0,
  mlPerSecond: null,
});
const tempProbe: Probe = {
  id: 'air',
  roomId: 'r',
  potId: null,
  kind: 'air_temperature',
  name: 'air',
  enabled: true,
  binding: mock,
  tank: null,
  alertBelow: null,
  alertAbove: null,
  calibration: null,
};

async function agentWith(
  config: Pick<AgentConfig, 'mode' | 'probes' | 'actuators'> & { schedules: unknown[] },
  drivers: MockDrivers,
  now: () => number,
): Promise<{ agent: Agent; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'grover-agent-'));
  const full = AgentConfig.parse({
    protocol: PROTOCOL_VERSION,
    agentId: 'pi-1',
    roomId: 'r',
    timezone: 'UTC',
    issuedAt: 1,
    ...config,
  });
  writeFileSync(join(dir, 'config.json'), JSON.stringify(full));
  const agent = new Agent(
    { agentId: 'pi-1', token: 't', hubUrl: 'mqtt://127.0.0.1:9', stateDir: dir, drivers: 'mock', version: 't' },
    drivers,
    now,
  );
  await agent.start();
  return { agent, dir };
}

function readings(dir: string): number {
  const outbox = new Outbox(join(dir, 'outbox.sqlite'));
  try {
    return outbox.peek().filter((e) => e.type === 'reading').length;
  } finally {
    outbox.close();
  }
}

function faults(dir: string): { subject: string; message: string }[] {
  const outbox = new Outbox(join(dir, 'outbox.sqlite'));
  try {
    return outbox.peek().flatMap((e) => (e.type === 'fault' ? [{ subject: e.subject, message: e.message }] : []));
  } finally {
    outbox.close();
  }
}

test('a timed run of a switch (an every rule with a duration) turns it on, then off after the duration', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  const { agent } = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [switchOf('fan', 'fan')],
      schedules: [
        {
          id: 'e',
          target: { type: 'actuator', actuatorId: 'fan' },
          rule: { kind: 'every', everyMinutes: 60, durationMs: 50 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  assert.equal(drivers.states.get('fan'), true, 'on at 10:00, the hour the rule fires');
  const end = Date.now() + 2000;
  while (drivers.states.get('fan') && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  assert.equal(drivers.states.get('fan'), false, 'off again once the 50 ms run is over');
  await agent.stop();
});

test('a scheduled probe read that fails is reported as a fault of the probe, and stores no reading', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  drivers.probe = async () => ({ read: async () => Promise.reject(new Error('bus error')) });
  const { agent, dir } = await agentWith(
    {
      mode: 'normal',
      probes: [tempProbe],
      actuators: [],
      schedules: [
        {
          id: 'p',
          target: { type: 'probe', probeId: 'air' },
          rule: { kind: 'every', everyMinutes: 60 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  const end = Date.now() + 2000;
  while (!faults(dir).length && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  await agent.stop();
  assert.deepEqual(faults(dir), [{ subject: 'probe air', message: 'bus error' }]);
  assert.equal(readings(dir), 0, 'no reading queued');
});

/** Mock drivers whose outputs named in `failing` throw when switched off, and stay on. */
function driversFailingOff(): { drivers: MockDrivers; failing: Set<string> } {
  const drivers = new MockDrivers();
  const failing = new Set<string>();
  const make = drivers.actuator.bind(drivers);
  drivers.actuator = async (a) => {
    const driver = await make(a);
    return {
      set: async (on) => {
        if (!on && failing.has(a.id)) throw new Error('i2c error');
        await driver.set(on);
      },
    };
  };
  return { drivers, failing };
}

// B-047: a failed switch-off was answered as done, and its fault said "switched off" every second.
test('a switch-off or Stop all that leaves an output on is answered as failed and names it', async (t) => {
  const { drivers, failing } = driversFailingOff();
  const { agent } = await agentWith(
    { mode: 'normal', probes: [], actuators: [switchOf('fan', 'fan'), switchOf('light', 'light')], schedules: [] },
    drivers,
    Date.now,
  );
  t.after(() => agent.stop());
  const off = { id: 'o', kind: 'switch', actuatorId: 'fan', on: false, source: 'manual' } as const;
  await agent.execute({ ...off, id: 'f', on: true });
  await agent.execute({ ...off, id: 'l', actuatorId: 'light', on: true });
  failing.add('fan');
  const one = await agent.execute(off);
  assert.equal(one.ok, false);
  assert.match(one.error ?? '', /\bfan failed to switch off/);
  assert.deepEqual(one.stuck, ['fan']);
  const all = await agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
  assert.equal(all.ok, false);
  assert.match(all.error ?? '', /\bfan failed to switch off/);
  assert.deepEqual(all.stuck, ['fan'], 'only the output still on');
  assert.equal(drivers.states.get('light'), false, 'the others are off');
  assert.deepEqual(agent.state.active, ['fan']);
  failing.clear();
  const again = await agent.execute({ id: 's2', kind: 'stop_all', source: 'manual' });
  assert.equal(again.ok, true);
  assert.deepEqual(agent.state.active, []);
});

test('a failed switch-off is one fault while it lasts, and "switched off by the watchdog" only once it is', async (t) => {
  const { drivers, failing } = driversFailingOff();
  const { agent, dir } = await agentWith(
    { mode: 'normal', probes: [], actuators: [switchOf('fan', 'fan')], schedules: [] },
    drivers,
    Date.now,
  );
  t.after(() => agent.stop());
  await agent.execute({ id: 'f', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  failing.add('fan');
  await agent.execute({ id: 'o', kind: 'switch', actuatorId: 'fan', on: false, source: 'manual' });
  for (let i = 0; i < 3; i++) await agent.tick();
  const stuck = faults(dir);
  assert.equal(stuck.length, 1, 'not repeated on every tick');
  assert.equal(stuck[0]!.subject, 'actuator fan');
  assert.match(stuck[0]!.message, /^failed to switch off/);
  assert.equal(drivers.states.get('fan'), true);
  failing.clear();
  for (let i = 0; i < 2; i++) await agent.tick();
  assert.equal(drivers.states.get('fan'), false, 'the watchdog kept trying');
  assert.deepEqual(
    faults(dir)
      .slice(1)
      .map((f) => f.message),
    ['had failed to switch off: switched off by the watchdog'],
  );
});

test('a probe read whose driver fails is answered with the error, not a value', async () => {
  const drivers = new MockDrivers();
  drivers.probe = async () => ({ read: async () => Promise.reject(new Error('bus error')) });
  const { agent } = await agentWith(
    { mode: 'normal', probes: [tempProbe], actuators: [], schedules: [] },
    drivers,
    Date.now,
  );
  const ack = await agent.execute({ id: 'r', kind: 'read', probeId: 'air', raw: false });
  assert.equal(ack.ok, false);
  assert.match(ack.error ?? '', /bus error/);
  await agent.stop();
});
