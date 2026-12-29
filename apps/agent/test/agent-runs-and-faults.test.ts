import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { AgentConfig, noTentConfig, PROTOCOL_VERSION, topics, type Actuator, type Probe } from '@grover/contracts';
import { Agent } from '../src/agent.ts';
import { MockDrivers } from '../src/drivers/mock.ts';
import { Outbox } from '../src/outbox.ts';

// Agent paths no other test ran: a timed run of a switch, a scheduled probe read that fails, a probe read command
// that fails. Each agent has a cached config and no hub (MQTT to a closed port).

const dirs: string[] = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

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
  dirs.push(dir);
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

test('a switch turned on by hand after Stop all holds: the old timed run no longer ends it (B-053)', async () => {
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
          rule: { kind: 'every', everyMinutes: 1, durationMs: 600 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  try {
    assert.equal(drivers.states.get('fan'), true, 'on at 10:00, the minute the rule fires');
    await agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
    assert.equal(drivers.states.get('fan'), false, 'Stop all switched it off');
    const ack = await agent.execute({ id: 'h', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
    assert.equal(ack.ok, true);
    await new Promise((r) => setTimeout(r, 1000));
    assert.equal(drivers.states.get('fan'), true, 'the hand switch holds past the end of the old run');
  } finally {
    await agent.stop();
  }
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

// B-051: a pump run is answered "queued", so a pump that then does not switch on must be logged as a fault.
const pumpOf = (id: string): Actuator => ({ ...switchOf(id, 'pump_grow'), maxRunMs: 5000, mlPerSecond: 1 });
const runOf = (actuatorId: string) => ({
  id: `run-${actuatorId}`,
  kind: 'run' as const,
  actuatorId,
  durationMs: 50,
  source: 'manual' as const,
});
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function faultsWithin(dir: string, ms: number): Promise<{ subject: string; message: string }[]> {
  const end = Date.now() + ms;
  while (!faults(dir).length && Date.now() < end) await settle(10);
  return faults(dir);
}

test('a pump run by hand that does not switch on is logged as a fault naming the pump', async () => {
  const drivers = new MockDrivers();
  drivers.actuator = async () => ({
    set: async (on) => {
      if (on) throw new Error('i2c error');
    },
  });
  const { agent, dir } = await agentWith(
    { mode: 'normal', probes: [], actuators: [pumpOf('grow-pump')], schedules: [] },
    drivers,
    Date.now,
  );
  assert.equal((await agent.execute(runOf('grow-pump'))).ok, true, 'queued');
  const found = await faultsWithin(dir, 2000);
  await agent.stop();
  assert.equal(found.length, 1);
  assert.match(`${found[0]!.subject} ${found[0]!.message}`, /grow-pump.*i2c error/);
});

test('a scheduled pump run that does not switch on is logged as a fault naming the pump', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  drivers.actuator = async () => ({
    set: async (on) => {
      if (on) throw new Error('i2c error');
    },
  });
  const { agent, dir } = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [pumpOf('grow-pump')],
      schedules: [
        {
          id: 'e',
          target: { type: 'actuator', actuatorId: 'grow-pump' },
          rule: { kind: 'every', everyMinutes: 60, durationMs: 50 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  const found = await faultsWithin(dir, 2000);
  await agent.stop();
  assert.equal(found.length, 1);
  assert.match(`${found[0]!.subject} ${found[0]!.message}`, /grow-pump.*i2c error/);
});

test('a queued pump run refused because the pump before it stuck on is logged as a fault naming the waiting pump', async () => {
  const drivers = new MockDrivers();
  let failOff = false;
  drivers.actuator = async (a) => ({
    set: async (on) => {
      if (!on && failOff && a.id === 'grow-pump') throw new Error('i2c error');
    },
  });
  const { agent, dir } = await agentWith(
    { mode: 'normal', probes: [], actuators: [pumpOf('grow-pump'), pumpOf('micro-pump')], schedules: [] },
    drivers,
    Date.now,
  );
  failOff = true;
  await agent.execute(runOf('grow-pump'));
  await agent.execute(runOf('micro-pump'));
  const found = await faultsWithin(dir, 2000);
  failOff = false;
  await agent.stop();
  assert.ok(
    found.some((f) => /micro-pump did not/.test(f.message)),
    JSON.stringify(found),
  );
});

test('pump runs dropped by Stop all, waiting or still switching on, log no fault', async () => {
  const drivers = new MockDrivers();
  drivers.actuator = async () => ({
    set: async (on) => {
      if (on) await settle(50);
    },
  });
  const { agent, dir } = await agentWith(
    { mode: 'normal', probes: [], actuators: [pumpOf('grow-pump'), pumpOf('micro-pump')], schedules: [] },
    drivers,
    Date.now,
  );
  await agent.execute(runOf('grow-pump'));
  await agent.execute(runOf('micro-pump'));
  await settle(10);
  await agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
  await settle(150);
  await agent.stop();
  assert.deepEqual(faults(dir), []);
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

test('Stop all names an output whose switch-on has not answered: it may still come on (B-047)', async (t) => {
  const drivers = new MockDrivers();
  drivers.actuator = async () => ({
    set: async (on) => {
      if (on) await new Promise(() => {});
    },
  });
  const { agent } = await agentWith(
    { mode: 'normal', probes: [], actuators: [switchOf('fan', 'fan')], schedules: [] },
    drivers,
    Date.now,
  );
  t.after(() => agent.stop());
  void agent.execute({ id: 'f', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  await settle(10);
  const all = await agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
  assert.equal(all.ok, false);
  assert.deepEqual(all.stuck, ['fan']);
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

test('settings that come back while a change is still waiting are applied last, not taken for the current ones (B-041)', async () => {
  const drivers = new MockDrivers();
  const normal = {
    mode: 'normal' as const,
    probes: [],
    actuators: [switchOf('fan', 'fan')],
    schedules: [
      {
        id: 'w',
        target: { type: 'actuator', actuatorId: 'fan' },
        rule: { kind: 'window', from: '00:00', to: '23:59' },
        enabled: true,
        days: null,
      },
    ],
  };
  const { agent } = await agentWith(normal, drivers, () => Date.parse('2026-06-01T10:00:30Z'));
  const send = (more: object) =>
    agent['onMessage'](
      topics.config('pi-1'),
      JSON.stringify({
        protocol: PROTOCOL_VERSION,
        agentId: 'pi-1',
        roomId: 'r',
        timezone: 'UTC',
        issuedAt: 2,
        ...more,
      }),
    );
  try {
    await Promise.all([send({ ...normal, mode: 'silent' }), send(normal)]);
    assert.equal(agent.state.config?.mode, 'normal', 'silent and back');

    await send({ ...normal, mode: 'off' });
    await Promise.all([send(normal), send({ ...normal, mode: 'off' })]);
    assert.equal(agent.state.config?.mode, 'off', 'on again and back to off');
    assert.equal(drivers.states.get('fan'), false, 'nothing runs in a tent that is off');

    const none = JSON.stringify(noTentConfig('pi-1'));
    await agent['onMessage'](topics.config('pi-1'), none);
    await Promise.all([send(normal), agent['onMessage'](topics.config('pi-1'), none)]);
    assert.equal(agent.state.config, null, 'a tent given and taken away again');
    assert.equal(drivers.states.get('fan'), false);
  } finally {
    await agent.stop();
  }
});
