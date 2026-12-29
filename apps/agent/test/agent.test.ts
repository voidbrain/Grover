import type { z } from 'zod';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { AgentConfig, PROTOCOL_VERSION, topics, type Actuator } from '@grover/contracts';
import { Agent } from '../src/agent.ts';
import { MockDrivers } from '../src/drivers/mock.ts';
import type { ActuatorDriver } from '../src/drivers/types.ts';
import { Outbox } from '../src/outbox.ts';

const dirs: string[] = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const mock = { driver: 'mock' as const };
const pump = (id: string, kind: Actuator['kind'], potId: string | null = null): Actuator => ({
  id,
  roomId: 'r',
  potId,
  kind,
  name: id,
  enabled: true,
  binding: mock,
  maxRunMs: 60_000,
  mlPerSecond: 10_000,
});

async function until(check: () => boolean): Promise<void> {
  const end = Date.now() + 5_000;
  while (!check()) {
    if (Date.now() > end) assert.fail('timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** An agent with a cached config and no hub (MQTT to a closed port): enough to drive tick() and execute(). */
async function agentWith(
  // The input shape: fields with defaults (a schedule's days) may be left out, as in configs saved before them.
  config: Omit<z.input<typeof AgentConfig>, 'protocol' | 'agentId' | 'roomId' | 'timezone' | 'issuedAt'>,
  drivers: MockDrivers,
  now: () => number,
) {
  const dir = mkdtempSync(join(tmpdir(), 'grover-agent-'));
  dirs.push(dir);
  mkdirSync(dir, { recursive: true });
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
  return agent;
}

test('scheduled pump runs wait while a feed runs', async () => {
  // 10:01: an odd minute, so the every-2-minutes schedule does not fire at start-up; it fires at 10:02, mid-feed.
  let t = Date.parse('2026-06-01T10:01:00Z');
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [
        {
          id: 'mix',
          roomId: 'r',
          potId: null,
          kind: 'water_level',
          name: 'mix',
          enabled: true,
          binding: mock,
          tank: 'mix',
          alertBelow: null,
          alertAbove: null,
          calibration: null,
        },
      ],
      actuators: [
        pump('pump-water', 'pump_water'),
        pump('pump-micro', 'pump_micro'),
        pump('pot-1-transfer', 'pump_transfer', 'pot-1'),
      ],
      schedules: [
        {
          id: 's',
          target: { type: 'actuator', actuatorId: 'pump-micro' },
          rule: { kind: 'every', everyMinutes: 2, durationMs: 50 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  const ack = await agent.execute({
    id: 'c1',
    kind: 'feed',
    plan: {
      feedId: 'f1',
      potId: 'pot-1',
      steps: [{ actuatorId: 'pump-water', tank: 'water', ml: 10, durationMs: 1 }],
      checks: [],
      settleMs: 2_000,
      transfer: {
        actuatorId: 'pot-1-transfer',
        maxMs: 100,
        sliceMs: 50,
        mixProbeId: null,
        mixEmptyLevel: 1,
        potProbeId: null,
        potMaxLevel: null,
      },
    },
  });
  assert.equal(ack.ok, true);
  t += 60_000; // 10:02: the micro pump schedule fires
  await agent.tick();
  await new Promise((r) => setTimeout(r, 120));
  assert.notEqual(drivers.states.get('pump-micro'), true);
  assert.equal(drivers.world.mix.nutrientMl, 0, 'no micro went into the batch');
  await agent.execute({ id: 'c2', kind: 'stop_all', source: 'manual' });
  await agent.stop();
});

test('a second stop() does not throw, and a concurrent one waits for the first', async () => {
  const agent = await agentWith(
    { mode: 'normal', probes: [], actuators: [], schedules: [] },
    new MockDrivers(),
    Date.now,
  );
  const first = agent.stop();
  const concurrent = agent.stop();
  await Promise.all([first, concurrent]);
  await agent.stop();
});

test('a command delivered after stop() began is refused, and everything is off when stop() settles (B-034)', async () => {
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [pump('pump-water', 'pump_water'), pump('fan', 'fan')],
      schedules: [],
    },
    drivers,
    Date.now,
  );
  const stopping = agent.stop();
  const run = await agent.execute({
    id: 'c1',
    kind: 'run',
    actuatorId: 'pump-water',
    durationMs: 5_000,
    source: 'manual',
  });
  const on = await agent.execute({ id: 'c2', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  await stopping;
  assert.equal(run.ok, false, 'a run command is refused once stop() began');
  assert.equal(on.ok, false, 'a switch-on command is refused once stop() began');
  assert.notEqual(drivers.states.get('pump-water'), true, 'the pump is off when stop() settles');
  assert.notEqual(drivers.states.get('fan'), true, 'the fan is off when stop() settles');
});

/** Mock outputs that note what is done to them; `opening` holds an output that is being opened, `on` a switch-on. */
class NotedDrivers extends MockDrivers {
  readonly log: string[] = [];
  opening: Promise<void> | null = null;
  switchingOn: Promise<void> | null = null;
  override async actuator(a: Actuator): Promise<ActuatorDriver> {
    this.log.push(`open ${a.id}`);
    await this.opening;
    const driver = await super.actuator(a);
    return {
      ...driver,
      set: async (on) => {
        this.log.push(`${on ? 'on' : 'off'} ${a.id}`);
        if (on) await this.switchingOn;
        await driver.set(on);
      },
    };
  }
  override async close(): Promise<void> {
    this.log.push('close');
    await super.close();
  }
}

/** The hub's config with a fan that is wanted on all day; `name` makes it new hardware, so its outputs are opened. */
const windowOn = (name: string) =>
  JSON.stringify(
    AgentConfig.parse({
      protocol: PROTOCOL_VERSION,
      agentId: 'pi-1',
      roomId: 'r',
      timezone: 'UTC',
      issuedAt: 2,
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('fan', 'fan'), name }],
      schedules: [
        {
          id: 'always',
          target: { type: 'actuator', actuatorId: 'fan' },
          rule: { kind: 'window', from: '00:00', to: '00:00' },
          enabled: true,
        },
      ],
    }),
  );
const fanOnly = { mode: 'normal' as const, probes: [], actuators: [pump('fan', 'fan')], schedules: [] };

test('the config of these tests does switch the fan on when the agent is not stopping', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  await agent['onMessage'](topics.config('pi-1'), windowOn('new'));
  assert.equal(drivers.states.get('fan'), true);
  await agent.stop();
  assert.equal(drivers.states.get('fan'), false);
});

test('a switch-on that never answers does not keep new settings, a tent set to off or Stop all from working (B-043)', async () => {
  let t = Date.parse('2026-06-01T10:01:30Z');
  let answer = () => {};
  const drivers = new (class extends MockDrivers {
    override async actuator(a: Actuator): Promise<ActuatorDriver> {
      const driver = await super.actuator(a);
      const set = async (on: boolean) => {
        if (on && a.id === 'fan') await new Promise<void>((r) => (answer = r));
        await driver.set(on);
      };
      return { ...driver, set };
    }
  })();
  const settings = {
    probes: [],
    actuators: [pump('fan', 'fan'), pump('light', 'light'), pump('dose', 'pump_micro')],
    schedules: [
      {
        id: 'l',
        target: { type: 'actuator' as const, actuatorId: 'light' },
        rule: { kind: 'window' as const, from: '10:05', to: '11:00' },
        enabled: true,
      },
      {
        id: 'p',
        target: { type: 'actuator' as const, actuatorId: 'dose' },
        rule: { kind: 'every' as const, everyMinutes: 5, durationMs: 50 },
        enabled: true,
      },
    ],
  };
  const agent = await agentWith({ mode: 'normal', ...settings }, drivers, () => t);
  const send = (mode: 'normal' | 'off', issuedAt: number) => {
    const actuators = settings.actuators.map((a) => (a.id === 'fan' ? { ...a, name: 'renamed' } : a));
    const ids = { protocol: PROTOCOL_VERSION, agentId: 'pi-1', roomId: 'r', timezone: 'UTC', issuedAt };
    return agent['onMessage'](
      topics.config('pi-1'),
      JSON.stringify(AgentConfig.parse({ ...ids, ...settings, actuators, mode })),
    );
  };
  const started: string[] = [];
  void agent.execute({ id: 'on', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  await new Promise((r) => setTimeout(r, 10));
  void send('normal', 2);
  void send('off', 3);
  await until(() => agent.state.config?.mode === 'off');
  t = Date.parse('2026-06-01T10:05:00Z');
  await agent.tick();
  for (const id of ['light', 'dose']) if (drivers.states.get(id)) started.push(id);
  assert.deepEqual(started, [], 'nothing starts in a tent that is off');
  assert.deepEqual(agent.state.active, ['fan'], 'it may still come on: reported on');
  const stopped = agent.execute({ id: 'stop', kind: 'stop_all', source: 'manual' });
  assert.ok(await Promise.race([stopped, new Promise((r) => setTimeout(r, 3_000).unref())]), 'Stop all answers');
  answer();
  await new Promise((r) => setTimeout(r, 20));
  await agent.tick();
  assert.equal(drivers.states.get('fan'), false, 'the late answer ends in off');
  assert.deepEqual(agent.state.active, []);
  await agent.stop();
});

test('a config that arrives after stop() began is ignored: no output is opened or switched on (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  drivers.log.length = 0;
  const stopping = agent.stop();
  const message = agent['onMessage'](topics.config('pi-1'), windowOn('new'));
  await stopping;
  assert.notEqual(drivers.states.get('fan'), true, 'off when stop() settles');
  await message;
  assert.deepEqual(drivers.log, ['close']);
  assert.notEqual(drivers.states.get('fan'), true, 'and it stays off');
});

test('a config being applied when stop() is called: stop() waits for it, and it switches nothing on (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  drivers.log.length = 0;
  let opened = () => {};
  drivers.opening = new Promise((r) => (opened = r));
  const faults: string[] = [];
  agent['fault'] = (subject: string, message: string) => void faults.push(`${subject}: ${message}`);
  const message = agent['onMessage'](topics.config('pi-1'), windowOn('new'));
  await until(() => drivers.log.includes('open fan'));
  const stopping = agent.stop();
  setTimeout(opened, 200);
  await stopping;
  assert.deepEqual(faults, [], 'the tick does not even try');
  assert.notEqual(drivers.states.get('fan'), true, 'off when stop() settles');
  await message;
  assert.deepEqual(drivers.log, ['open fan', 'off fan', 'close'], 'nothing on, and nothing after the drivers closed');
});

test('what is on goes off at once when stop() is called, also while a config is still being applied (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  assert.equal(
    (await agent.execute({ id: 'c1', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' })).ok,
    true,
  );
  let opened = () => {};
  drivers.opening = new Promise((r) => (opened = r));
  drivers.log.length = 0;
  const message = agent['onMessage'](topics.config('pi-1'), windowOn('new'));
  await until(() => drivers.log.includes('open fan'));
  const stopping = agent.stop();
  try {
    await until(() => drivers.states.get('fan') === false);
  } finally {
    opened();
    await stopping;
    await message;
  }
});

test('a switch-on under way when stop() is called is off again when stop() settles (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  drivers.log.length = 0;
  let reached = () => {};
  drivers.switchingOn = new Promise((r) => (reached = r));
  const on = agent.execute({ id: 'c1', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  await until(() => drivers.log.includes('on fan'));
  const stopping = agent.stop();
  setTimeout(reached, 200);
  await stopping;
  assert.equal(drivers.states.get('fan'), false, 'off when stop() settles');
  assert.equal((await on).ok, false);
  assert.deepEqual(drivers.log, ['on fan', 'off fan', 'close']);
});

/** Fans a, b and c, all wanted on from now; `hang` names the outputs whose switch-on waits for `answer`. */
async function threeFans(hang: Record<string, Promise<void>>) {
  let t = Date.parse('2026-06-01T10:00:30Z');
  const log: string[] = [];
  const drivers = new (class extends MockDrivers {
    override async actuator(a: Actuator): Promise<ActuatorDriver> {
      const driver = await super.actuator(a);
      return {
        ...driver,
        set: async (on) => {
          log.push(`${on ? 'on' : 'off'} ${a.id}`);
          if (on) await hang[a.id];
          await driver.set(on);
        },
      };
    }
  })();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: ['a', 'b', 'c'].map((id) => pump(id, 'fan')),
      schedules: ['a', 'b', 'c'].map((id) => ({
        id,
        target: { type: 'actuator' as const, actuatorId: id },
        rule: { kind: 'window' as const, from: '10:01', to: '11:00' },
        enabled: true,
      })),
    },
    drivers,
    () => t,
  );
  log.length = 0;
  t += 60_000;
  void agent.tick();
  await until(() => log.includes('on a'));
  return { agent, drivers, log };
}
const settles = (stopping: Promise<void>) =>
  Promise.race([stopping.then(() => true), new Promise((r) => setTimeout(() => r(false), 4_500).unref())]);

test('a tick under way when stop() is called switches nothing more on (B-034)', async () => {
  let answer = () => {};
  const { agent, drivers, log } = await threeFans({
    a: new Promise((r) => (answer = r)),
    c: new Promise(() => {}), // never answers: were it switched on, b would stay on until the process leaves
  });
  const stopping = agent.stop();
  setTimeout(answer, 100);
  assert.equal(await settles(stopping), true, 'stop() settles');
  assert.deepEqual(log, ['on a', 'off a']);
  for (const id of ['a', 'b', 'c']) assert.notEqual(drivers.states.get(id), true, id);
});

test('an output that never answers inside a tick does not keep stop() from settling (B-034)', async () => {
  const { agent, log } = await threeFans({ a: new Promise(() => {}) });
  assert.equal(await settles(agent.stop()), true);
  // Since B-050 it is also told to switch off again.
  assert.deepEqual(
    log.filter((l) => l.startsWith('on')),
    ['on a'],
    'the others were not switched on',
  );
});

test('an output that never opens while a config is applied does not keep stop() from settling (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  drivers.opening = new Promise(() => {});
  drivers.log.length = 0;
  void agent['onMessage'](topics.config('pi-1'), windowOn('new'));
  await until(() => drivers.log.includes('open fan'));
  assert.equal(await settles(agent.stop()), true);
});

test('a switch-on that never returns does not keep stop() from settling (B-034)', async () => {
  const drivers = new NotedDrivers();
  const agent = await agentWith(fanOnly, drivers, Date.now);
  drivers.switchingOn = new Promise(() => {});
  void agent.execute({ id: 'c1', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
  await until(() => drivers.log.includes('on fan'));
  const settled = await Promise.race([
    agent.stop().then(() => true),
    new Promise((r) => setTimeout(() => r(false), 5_000).unref()),
  ]);
  assert.equal(settled, true);
});

test('a window switch that fails is tried again on the next tick', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  let fail = true;
  const real = drivers.actuator.bind(drivers);
  drivers.actuator = async (a) => {
    const d = await real(a);
    return { set: async (on) => (fail && on ? Promise.reject(new Error('relay busy')) : d.set(on)) };
  };
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
      schedules: [
        {
          id: 'w',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '06:00', to: '00:00' },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  assert.notEqual(drivers.states.get('light'), true, 'first attempt failed');
  fail = false;
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'retried and on');
  await agent.stop();
});

test('a dark rule keeps the light off', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
      schedules: [
        { id: 'd', target: { type: 'actuator', actuatorId: 'light' }, rule: { kind: 'dark' }, enabled: true },
      ],
    },
    drivers,
    () => t,
  );
  // Dark is re-asserted on every tick (review of #20): a light the schedule or a timer left on goes off.
  await agent.tick();
  assert.equal(drivers.states.get('light'), false);
  // Requirement changed by the owner, 2026-12-14 (F-032): "Dark wins (today): the light stays off but a command (not
  // a timer) can still light up". A light switched on by hand stays on until it is switched off.
  await agent.execute({ id: 'c', kind: 'switch', actuatorId: 'light', on: true, source: 'manual' });
  assert.equal(drivers.states.get('light'), true, 'switched on by hand');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'a direct command overrides dark');
  await agent.execute({ id: 'c2', kind: 'switch', actuatorId: 'light', on: false, source: 'mcp' });
  await agent.execute({ id: 'c3', kind: 'switch', actuatorId: 'light', on: true, source: 'timer' });
  await agent.tick();
  assert.equal(drivers.states.get('light'), false, 'once off, dark holds again, also against a timer revert');
  await agent.stop();
});

test('a light switched on by hand during dark goes off when the next dark day starts (F-032)', async () => {
  let t = Date.parse('2026-06-01T22:00:00Z');
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
      schedules: [
        { id: 'd', target: { type: 'actuator', actuatorId: 'light' }, rule: { kind: 'dark' }, enabled: true },
      ],
    },
    drivers,
    () => t,
  );
  await agent.execute({ id: 'c', kind: 'switch', actuatorId: 'light', on: true, source: 'mcp' });
  await agent.tick();
  assert.equal(drivers.states.get('light'), true);
  t = Date.parse('2026-06-02T00:01:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), false, 'the override lasts the day it was given');
  await agent.stop();
});

test('readings come out calibrated (with temperature compensation); a raw read is the driver value, not stored', async () => {
  const t = Date.parse('2026-06-01T10:01:00Z');
  const drivers = new MockDrivers();
  // The mock pH probe reads the simulated solution; treat that number as "volts" for the test.
  const probe = (id: string, kind: 'ph' | 'water_temperature', calibration: unknown = null) => ({
    id,
    roomId: 'r',
    potId: 'pot-1',
    kind,
    name: id,
    enabled: true,
    binding: mock,
    tank: null,
    alertBelow: null,
    alertAbove: null,
    calibration,
  });
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [
        probe('temp', 'water_temperature'),
        probe('ph', 'ph', {
          points: [
            { raw: 0, value: 7, tempC: 25, takenOn: '2026-06-01' },
            { raw: 1, value: 6, tempC: 25, takenOn: '2026-06-01' },
          ],
          compensation: 'ph',
          tempProbeId: 'temp',
          calibratedAt: 123,
        }),
      ] as never,
      actuators: [],
      schedules: [],
    },
    drivers,
    () => t,
  );
  const raw = await agent.execute({ id: 'r1', kind: 'read', probeId: 'ph', raw: true });
  const before = agent.state.queued;
  // value = 7 - raw at 25 °C; the water temperature (about 21 °C) scales the distance from 7 by 298.15/(T+273.15).
  await agent.execute({ id: 't', kind: 'read', probeId: 'temp', raw: false });
  const read = await agent.execute({ id: 'r2', kind: 'read', probeId: 'ph', raw: false });
  const temp = (await agent.execute({ id: 't2', kind: 'read', probeId: 'temp', raw: true })).value!;
  const expected = 7 + (7 - raw.value! - 7) * (298.15 / (temp + 273.15));
  assert.ok(Math.abs(read.value! - expected) < 0.05, `calibrated ${read.value} ≈ ${expected}`);
  assert.equal(read.calibratedAt, 123, 'the reading names the calibration it applied');
  assert.equal(raw.calibratedAt, null, 'a raw read applied none');
  assert.equal(agent.state.queued, before + 2, 'the raw reads queued no event; the two normal reads did');
  await agent.stop();
});

test('a schedule limited to weekdays does nothing on a Saturday (F-016)', async () => {
  const saturday = Date.parse('2026-11-28T10:00:00Z');
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
      schedules: [
        {
          id: 'w',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '06:00', to: '00:00' },
          enabled: true,
          days: [1, 2, 3, 4, 5],
        },
      ],
    },
    drivers,
    () => saturday,
  );
  await agent.tick();
  assert.notEqual(drivers.states.get('light'), true, 'off on Saturday');
  await agent.stop();
});

// Review of #27: what the tick does on a day a schedule does not run.
const at = (iso: string) => Date.parse(iso);
const lightOnly = { ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null };

test('a window past midnight holds into the next day, and ends at its time (in the tick)', async () => {
  let t = at('2026-11-27T21:59:00Z'); // Friday
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [lightOnly],
      schedules: [
        {
          id: 'w',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '22:00', to: '06:00' },
          enabled: true,
          days: [5],
        },
      ],
    },
    drivers,
    () => t,
  );
  t = at('2026-11-27T22:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'Friday 22:00 on');
  t = at('2026-11-28T03:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'Saturday 03:00 still Friday night');
  t = at('2026-11-28T06:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), false, 'Saturday 06:00 off');
  await agent.stop();
});

test('on a day it does not run, a switch turned on by hand holds until that day ends, not for days', async () => {
  let t = at('2026-11-28T12:00:00Z'); // Saturday; the window runs Monday to Friday
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [lightOnly],
      schedules: [
        {
          id: 'w',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '06:00', to: '20:00' },
          enabled: true,
          days: [1, 2, 3, 4, 5],
        },
      ],
    },
    drivers,
    () => t,
  );
  await agent.tick();
  await agent.execute({ id: 'c', kind: 'switch', actuatorId: 'light', on: true, source: 'manual' });
  t = at('2026-11-28T18:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'held through Saturday');
  t = at('2026-11-29T00:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), false, 'off when Sunday starts');
  await agent.stop();
});

test('on a day it does not run, dark is not held and timed runs do not fire', async () => {
  const t = at('2026-11-28T10:00:00Z'); // Saturday
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [lightOnly, pump('pump-water', 'pump_water')],
      schedules: [
        {
          id: 'd',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'dark' },
          enabled: true,
          days: [1],
        },
        {
          id: 'e',
          target: { type: 'actuator', actuatorId: 'pump-water' },
          rule: { kind: 'every', everyMinutes: 60, durationMs: 1000 },
          enabled: true,
          days: [1],
        },
      ],
    },
    drivers,
    () => t,
  );
  await agent.execute({ id: 'c', kind: 'switch', actuatorId: 'light', on: true, source: 'manual' });
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'dark only on Mondays');
  assert.notEqual(drivers.states.get('pump-water'), true, 'no Monday run on a Saturday');
  assert.equal(agent.state.active.includes('pump-water'), false);
  await agent.stop();
});

test('a day-start edge does not cut another schedule of the same switch (weekday and weekend windows)', async () => {
  let t = at('2026-11-28T19:59:00Z'); // Saturday
  const drivers = new MockDrivers();
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [lightOnly],
      schedules: [
        {
          id: 'weekdays',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '06:00', to: '20:00' },
          enabled: true,
          days: [1, 2, 3, 4, 5],
        },
        {
          id: 'weekend',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '20:00', to: '02:00' },
          enabled: true,
          days: [6, 7],
        },
      ],
    },
    drivers,
    () => t,
  );
  await agent.tick();
  t = at('2026-11-28T20:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'Saturday 20:00 on');
  t = at('2026-11-29T00:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'Sunday 00:00: still Saturday night');
  t = at('2026-11-29T02:00:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), false, 'Sunday 02:00 off');
  await agent.stop();
});

test('a light window is not lost while its switch was stuck after a failed switch-on (review of #32)', async () => {
  let t = Date.parse('2026-06-01T09:59:00Z');
  const drivers = new MockDrivers();
  let fail = false;
  const real = drivers.actuator.bind(drivers);
  drivers.actuator = async (a) => {
    const d = await real(a);
    return { set: async (on) => (fail ? Promise.reject(new Error('i2c write failed')) : d.set(on)) };
  };
  const agent = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
      schedules: [
        {
          id: 'w',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '10:00', to: '20:00' },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  await agent.tick();
  fail = true;
  t = Date.parse('2026-06-01T10:00:00Z');
  await agent.tick(); // switch-on fails, the switch-off after it too: stuck
  t = Date.parse('2026-06-01T10:01:00Z');
  await agent.tick(); // still failing
  fail = false;
  t = Date.parse('2026-06-01T10:02:00Z');
  await agent.tick();
  assert.equal(drivers.states.get('light'), true, 'on inside its window once the bus works again');
  await agent.stop();
});

// B-006: a cached config.json saved by the previous agent version must not leave the agent idle until the hub answers.
async function agentWithCachedJson(cached: unknown, drivers: MockDrivers, now: () => number) {
  const dir = mkdtempSync(join(tmpdir(), 'grover-agent-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'config.json'), JSON.stringify(cached));
  const agent = new Agent(
    { agentId: 'pi-1', token: 't', hubUrl: 'mqtt://127.0.0.1:9', stateDir: dir, drivers: 'mock', version: 't' },
    drivers,
    now,
  );
  await agent.start();
  return { agent, dir };
}

/** The events the agent queued for the hub, read back from its outbox after it stopped. */
function queuedEvents(dir: string) {
  const outbox = new Outbox(join(dir, 'outbox.sqlite'));
  try {
    return outbox.peek();
  } finally {
    outbox.close();
  }
}

const cachedWindow = (protocol: unknown) => ({
  protocol,
  agentId: 'pi-1',
  roomId: 'r',
  mode: 'normal',
  probes: [],
  actuators: [{ ...pump('light', 'light'), maxRunMs: 0, mlPerSecond: null }],
  // Saved before the schedule had `days`: the field takes its default.
  schedules: [
    {
      id: 'w',
      target: { type: 'actuator', actuatorId: 'light' },
      rule: { kind: 'window', from: '06:00', to: '20:00' },
      enabled: true,
    },
  ],
  timezone: 'UTC',
  issuedAt: 1,
});

test('a cached config of the previous protocol runs its schedules with no hub (B-006)', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  const { agent, dir } = await agentWithCachedJson(cachedWindow(PROTOCOL_VERSION - 1), drivers, () => t);
  try {
    assert.ok(agent.state.config, 'the cached config is in use');
    assert.equal(agent.state.config.schedules[0]!.days, null, 'a new field takes its default');
    await agent.tick();
    assert.equal(drivers.states.get('light'), true, 'the light window runs without the hub');
  } finally {
    await agent.stop();
  }
  assert.deepEqual(
    queuedEvents(dir).filter((e) => e.type === 'fault'),
    [],
    'no fault for an older cached config',
  );
});

for (const [name, protocol] of [
  ['a newer', PROTOCOL_VERSION + 1],
  ['an unknown', 'v6'],
] as const) {
  test(`a cached config of ${name} protocol is refused with a fault (B-006)`, async () => {
    const t = Date.parse('2026-06-01T10:00:00Z');
    const drivers = new MockDrivers();
    const { agent, dir } = await agentWithCachedJson(cachedWindow(protocol), drivers, () => t);
    try {
      assert.equal(agent.state.config, null, 'not used');
      await agent.tick();
      assert.notEqual(drivers.states.get('light'), true, 'nothing runs');
    } finally {
      await agent.stop();
    }
    const faults = queuedEvents(dir).filter((e) => e.type === 'fault');
    assert.equal(faults.length, 1, 'one fault for the hub');
    assert.equal(faults[0]!.type === 'fault' && faults[0]!.subject, 'config');
  });
}

// F-032-T01: the config carries the open timers (protocol 7). A timer holds its actuator across its schedule edges;
// opening or closing one touches only its actuator; a command right after the config that closed a timer is the last
// word; past its due time with no hub to revert it, the actuator catches up to its schedules.
function timerRig() {
  const clock = { t: Date.parse('2026-06-01T07:00:00Z') };
  const sw = (id: string, kind: Actuator['kind']): Actuator => ({ ...pump(id, kind), maxRunMs: 0, mlPerSecond: null });
  const win = (id: string, actuatorId: string) => ({
    id,
    roomId: 'r',
    name: id,
    enabled: true,
    target: { type: 'actuator' as const, actuatorId },
    rule: { kind: 'window' as const, from: '08:00', to: '20:00' },
  });
  const config = (timers: { actuatorId: string; on: boolean; until: number }[] = []) =>
    AgentConfig.parse({
      protocol: PROTOCOL_VERSION,
      agentId: 'pi-1',
      roomId: 'r',
      timezone: 'UTC',
      issuedAt: 1,
      mode: 'normal',
      probes: [],
      actuators: [sw('fan', 'fan'), sw('light', 'light')],
      schedules: [win('w-fan', 'fan'), win('w-light', 'light')],
      timers,
    });
  const deliver = (agent: Agent, topic: 'config' | 'commands', body: unknown) =>
    (agent as unknown as { onMessage(t: string, p: string): Promise<void> }).onMessage(
      `grover/agents/pi-1/${topic}`,
      JSON.stringify(body),
    );
  const command = (body: object) => ({ id: crypto.randomUUID(), source: 'manual', ...body });
  const at = (hhmm: string) => Date.parse(`2026-06-01T${hhmm}:00Z`);
  return { clock, config, deliver, command, at };
}

async function timerAgent(r: ReturnType<typeof timerRig>, drivers: MockDrivers) {
  const agent = await agentWith(r.config(), drivers, () => r.clock.t);
  // As over MQTT: the first config the hub sends, so later ones are compared with it.
  await r.deliver(agent, 'config', { ...r.config(), issuedAt: 2 });
  return agent;
}

test('an open timer holds its switch across a window edge, and the timer config leaves the other switches alone (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  const agent = await timerAgent(r, drivers);
  try {
    assert.equal(drivers.states.get('light'), true, 'the light window is on');
    await r.deliver(agent, 'commands', r.command({ kind: 'switch', actuatorId: 'light', on: false }));
    // As the hub sends it: the config with the timer, then the switch that opens it.
    await r.deliver(agent, 'config', r.config([{ actuatorId: 'fan', on: true, until: r.at('21:00') }]));
    await r.deliver(agent, 'commands', r.command({ kind: 'switch', actuatorId: 'fan', on: true, source: 'mcp' }));
    assert.equal(drivers.states.get('light'), false, 'opening the fan timer did not switch the light back on');
    assert.equal(drivers.states.get('fan'), true);
    r.clock.t = r.at('20:00');
    await agent.tick();
    assert.equal(drivers.states.get('fan'), true, 'the 20:00 edge did not act on the timed fan');
    await r.deliver(agent, 'config', r.config()); // the hub closed it (cancelled)
    assert.equal(drivers.states.get('fan'), true, 'closing the timer does not switch the fan: the hub decides that');
    assert.equal(drivers.states.get('light'), false, 'nor the light');
  } finally {
    await agent.stop();
  }
});

for (const [name, body] of [
  ['a manual switch-off', { kind: 'switch', actuatorId: 'fan', on: false }],
  ['Stop all', { kind: 'stop_all' }],
] as const) {
  test(`${name} right after the config that closes a timer is the last word (F-032)`, async () => {
    const r = timerRig();
    r.clock.t = r.at('07:00');
    const drivers = new MockDrivers();
    const agent = await timerAgent(r, drivers);
    try {
      // Timed off from 07:00 to 09:00, across the 08:00 edge; at 08:30 the owner cancels it.
      await r.deliver(agent, 'config', r.config([{ actuatorId: 'fan', on: false, until: r.at('09:00') }]));
      r.clock.t = r.at('08:30');
      await agent.tick();
      assert.equal(drivers.states.get('fan'), false, 'held off across the edge');
      // Back to back, as MQTT delivers them: the config first (the hub publishes it before the command).
      await Promise.all([r.deliver(agent, 'config', r.config()), r.deliver(agent, 'commands', r.command(body))]);
      await agent.tick();
      assert.equal(drivers.states.get('fan'), false, 'no window catch-up undid the command');
      if (body.kind === 'stop_all')
        assert.equal(drivers.states.get('light'), false, 'Stop all holds for the light too');
    } finally {
      await agent.stop();
    }
  });
}

test('past its due time with no hub to revert it, the timed switch catches up to its window (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('07:00');
  const drivers = new MockDrivers();
  const agent = await timerAgent(r, drivers);
  try {
    await r.deliver(agent, 'config', r.config([{ actuatorId: 'fan', on: false, until: r.at('09:00') }]));
    r.clock.t = r.at('08:30');
    await agent.tick();
    assert.equal(drivers.states.get('fan'), false, 'held');
    assert.equal(drivers.states.get('light'), true, 'the light window is not held');
    r.clock.t = r.at('09:01');
    await agent.tick();
    assert.equal(drivers.states.get('fan'), true, 'due: back to its window');
  } finally {
    await agent.stop();
  }
});

test('a command right after a config runs after that config is applied: its window catch-up cannot undo it (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  const agent = await timerAgent(r, drivers);
  try {
    await r.deliver(agent, 'commands', r.command({ kind: 'switch', actuatorId: 'fan', on: false }));
    const edited = r.config();
    edited.schedules[0]!.rule = { kind: 'window', from: '08:00', to: '21:00' };
    await Promise.all([
      r.deliver(agent, 'config', edited),
      r.deliver(agent, 'commands', r.command({ kind: 'switch', actuatorId: 'fan', on: false })),
    ]);
    assert.equal(drivers.states.get('fan'), false, 'the edited window caught up first, then the switch');
  } finally {
    await agent.stop();
  }
});

test('after a restart with a timed switch open, the agent puts the switch back in its timed state (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  // The cached config: fan timed on until 21:00, its window (22:00 to 23:00) wants it off.
  const cached = r.config([{ actuatorId: 'fan', on: true, until: r.at('21:00') }]);
  cached.schedules[0]!.rule = { kind: 'window', from: '22:00', to: '23:00' };
  const agent = await agentWith(cached, drivers, () => r.clock.t);
  try {
    assert.equal(drivers.states.get('fan'), true, 'on again after the restart, though its window wants it off');
  } finally {
    await agent.stop();
  }
});

test('a timer does not override a dark rule: the light stays off (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  const dark = r.config([]);
  dark.schedules[1]!.rule = { kind: 'dark' };
  const agent = await agentWith(dark, drivers, () => r.clock.t);
  try {
    await r.deliver(agent, 'config', { ...dark, timers: [{ actuatorId: 'light', on: true, until: r.at('21:00') }] });
    await agent.tick();
    assert.equal(drivers.states.get('light'), false, 'dark holds the light off');
  } finally {
    await agent.stop();
  }
});

test('two ticks at once run one after the other (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  const agent = await agentWith(r.config(), drivers, () => r.clock.t);
  try {
    const order: string[] = [];
    const tick = (agent as unknown as { runTick(): Promise<void> }).runTick?.bind(agent);
    assert.ok(tick, 'the tick body is runTick, behind a queue');
    (agent as unknown as { runTick(): Promise<void> }).runTick = async () => {
      order.push('start');
      await new Promise((res) => setTimeout(res, 20));
      order.push('end');
    };
    await Promise.all([agent.tick(), agent.tick()]);
    assert.deepEqual(order, ['start', 'end', 'start', 'end']);
  } finally {
    await agent.stop();
  }
});

test('the hub revert ends the hold even when the agent clock is behind the due time (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('09:00');
  const drivers = new MockDrivers();
  const agent = await timerAgent(r, drivers);
  try {
    await r.deliver(agent, 'config', r.config([{ actuatorId: 'fan', on: false, until: r.at('09:30') }]));
    await agent.tick();
    assert.equal(drivers.states.get('fan'), false);
    r.clock.t = r.at('09:29'); // the hub's clock says 09:30: it reverts
    await r.deliver(agent, 'commands', r.command({ kind: 'switch', actuatorId: 'fan', on: true, source: 'timer' }));
    await agent.tick();
    assert.equal(drivers.states.get('fan'), true, 'the hold did not switch it off again');
    await r.deliver(agent, 'config', r.config()); // then the hub closes the timer
    await agent.tick();
    assert.equal(drivers.states.get('fan'), true);
  } finally {
    await agent.stop();
  }
});

test('Stop all ends every timer hold, even with no config after it (F-032)', async () => {
  const r = timerRig();
  r.clock.t = r.at('07:00');
  const drivers = new MockDrivers();
  const agent = await timerAgent(r, drivers);
  try {
    await r.deliver(agent, 'config', r.config([{ actuatorId: 'fan', on: true, until: r.at('09:00') }]));
    await agent.tick();
    assert.equal(drivers.states.get('fan'), true);
    await r.deliver(agent, 'commands', r.command({ kind: 'stop_all' }));
    await agent.tick();
    assert.equal(drivers.states.get('fan'), false, 'the hold did not switch it on again');
  } finally {
    await agent.stop();
  }
});
