import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { AgentConfig, PROTOCOL_VERSION, topics, type Actuator, type Probe, type Schedule } from '@grover/contracts';
import { Agent } from '../src/agent.ts';
import { MockDrivers } from '../src/drivers/mock.ts';
import { Outbox } from '../src/outbox.ts';

const dirs: string[] = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

// B-050: an output whose driver never answers must not hold up anything else, and never passes for off.
const output = (id: string, kind: Actuator['kind'] = 'fan'): Actuator => ({
  id,
  roomId: 'r',
  potId: null,
  kind,
  name: id,
  enabled: true,
  binding: { driver: 'mock' },
  maxRunMs: kind.startsWith('pump') ? 5000 : 0,
  mlPerSecond: null,
});
const window = (actuatorId: string, from: string, to: string): Schedule => ({
  id: `w-${actuatorId}`,
  target: { type: 'actuator', actuatorId },
  rule: { kind: 'window', from, to },
  enabled: true,
  days: null,
});
const never = () => new Promise<never>(() => {});
const within = <T>(p: Promise<T>, ms: number): Promise<T | 'nothing'> =>
  Promise.race([p, new Promise<'nothing'>((r) => setTimeout(() => r('nothing'), ms).unref())]);

const probe = (id: string): Probe => ({
  id,
  roomId: 'r',
  potId: null,
  tank: null,
  kind: 'air_temperature',
  name: id,
  enabled: true,
  binding: { driver: 'mock' },
  calibration: null,
  alertBelow: null,
  alertAbove: null,
});

/** Outputs that never answer what `hangs` lists, as "on fan" or "open fan", or once, as "once off fan"; `calls` has every call. */
class Hanging extends MockDrivers {
  readonly hangs = new Set<string>();
  /** Calls that throw, listed the same way. */
  readonly fails = new Set<string>();
  /** What the switch-on of an output listed as "late" waits for. */
  late: Promise<void> = Promise.resolve();
  closed = false;
  /** How long every switch-off takes, in ms. */
  slowOff = 0;
  readonly calls: string[] = [];
  /** Calls that took effect, in that order. */
  readonly landed: string[] = [];
  override async actuator(a: Actuator) {
    if (this.hangs.has(`open ${a.id}`)) await never();
    const driver = await super.actuator(a);
    return {
      set: async (on: boolean) => {
        const call = `${on ? 'on' : 'off'} ${a.id}`;
        this.calls.push(call);
        if (this.hangs.has(call)) await never();
        if (this.hangs.delete(`once ${call}`)) await never();
        if (on && this.hangs.has(`late ${a.id}`)) await this.late;
        if (this.fails.has(call)) throw new Error('i2c error');
        if (!on && this.slowOff) await new Promise((r) => setTimeout(r, this.slowOff));
        await driver.set(on);
        this.landed.push(call);
      },
    };
  }
  /** The ports of probes that were closed. */
  readonly closedPorts: string[] = [];
  override async probe(p: Probe) {
    this.calls.push(`open ${p.id}`);
    if (this.hangs.has(`open ${p.id}`)) await never();
    if (this.fails.has(`open ${p.id}`)) throw new Error('no such port');
    const driver = await super.probe(p);
    return {
      ...driver,
      close: () => {
        if (this.fails.has(`close ${p.id}`)) throw new Error('no such port');
        if (this.hangs.has(`close ${p.id}`)) return never();
        this.closedPorts.push(p.id);
        return Promise.resolve();
      },
    };
  }
  override async close() {
    this.closed = true;
  }
}

const config = (actuators: Actuator[], schedules: Schedule[] = [], more: Partial<AgentConfig> = {}) =>
  AgentConfig.parse({
    protocol: PROTOCOL_VERSION,
    agentId: 'pi-1',
    roomId: 'r',
    timezone: 'UTC',
    issuedAt: 1,
    mode: 'normal',
    probes: [],
    actuators,
    schedules,
    ...more,
  });

async function rig(t: TestContext, first: AgentConfig, leftOn: Actuator[] = []) {
  const clock = { now: Date.parse('2026-06-01T10:00:30Z') };
  const dir = mkdtempSync(join(tmpdir(), 'grover-never-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'config.json'), JSON.stringify(first));
  if (leftOn.length) writeFileSync(join(dir, 'still-on.json'), JSON.stringify(leftOn));
  const drivers = new Hanging();
  const agent = new Agent(
    { agentId: 'pi-1', token: 't', hubUrl: 'mqtt://127.0.0.1:9', stateDir: dir, drivers: 'mock', version: 't' },
    drivers,
    () => clock.now,
  );
  await agent.start();
  t.after(() => agent.stop());
  const events = () => {
    const outbox = new Outbox(join(dir, 'outbox.sqlite'));
    try {
      return outbox.peek();
    } finally {
      outbox.close();
    }
  };
  const faults = () => events().flatMap((e) => (e.type === 'fault' ? [`${e.subject} ${e.message}`] : []));
  const saved = join(dir, 'still-on.json');
  const stillOn = () => (existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')).map((a: Actuator) => a.id) : []);
  const apply = (c: AgentConfig) => agent['onMessage'](topics.config('pi-1'), JSON.stringify(c));
  const switchTo = (actuatorId: string, on: boolean) =>
    agent.execute({ id: `${actuatorId}-${on}`, kind: 'switch', actuatorId, on, source: 'manual' });
  return { agent, drivers, clock, events, faults, stillOn, apply, switchTo };
}

test('one output that never answers does not stop the schedules of the others; a fault names it, and it is never off', async (t) => {
  const r = await rig(
    t,
    config(
      [output('fan'), output('light', 'light')],
      [window('fan', '10:01', '11:00'), window('light', '10:00', '10:02')],
    ),
  );
  assert.equal(r.drivers.states.get('light'), true);
  r.drivers.hangs.add('on fan');
  r.clock.now += 60_000;
  assert.notEqual(await within(r.agent.tick(), 5_000), 'nothing', 'the tick ends');
  r.clock.now += 60_000;
  await within(r.agent.tick(), 5_000);
  assert.equal(r.drivers.states.get('light'), false, 'the light went off at 10:02');
  assert.deepEqual(r.agent.state.active, ['fan'], 'it may still come on');
  assert.ok(r.faults().some((f) => f.includes('fan')));
});

test('a switch-off that never answers is reported and sent again, and the others go on', async (t) => {
  const r = await rig(t, config([output('fan'), output('light', 'light')], [window('light', '10:00', '10:02')]));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('off fan');
  const before = r.drivers.calls.length;
  const ack = await within(r.switchTo('fan', false), 5_000);
  assert.ok(ack !== 'nothing');
  assert.deepEqual([ack.ok, ack.stuck], [false, ['fan']]);
  r.clock.now += 120_000;
  for (let i = 0; i < 3; i++) await within(r.agent.tick(), 5_000);
  assert.equal(r.drivers.states.get('light'), false);
  assert.deepEqual(r.agent.state.active, ['fan']);
  assert.ok(r.drivers.calls.slice(before).filter((c) => c === 'off fan').length > 1, 'every retry is really sent');
});

test('a switch-off given while its switch-on never answers is answered as failed', async (t) => {
  const r = await rig(t, config([output('fan')]));
  r.drivers.hangs.add('on fan');
  void r.switchTo('fan', true);
  const ack = await within(r.switchTo('fan', false), 6_000);
  assert.ok(ack !== 'nothing');
  assert.deepEqual([ack.ok, ack.stuck], [false, ['fan']]);
});

test('a hand switch-on that never answers does not stop the ticks: the windows and the caps of the others go on', async (t) => {
  const r = await rig(
    t,
    config(
      [output('fan'), output('light', 'light')],
      [window('fan', '10:05', '11:00'), window('light', '09:00', '10:10')],
    ),
  );
  r.drivers.hangs.add('on fan');
  void r.switchTo('fan', true);
  await new Promise((done) => setTimeout(done, 20));
  r.clock.now += 6 * 60_000;
  assert.notEqual(await within(r.agent.tick(), 8_000), 'nothing', 'the tick ends');
  r.clock.now += 6 * 60_000;
  assert.notEqual(await within(r.agent.tick(), 8_000), 'nothing', 'and the next');
  assert.equal(r.drivers.states.get('light'), false, 'the light went off at 10:10');
  assert.equal(r.drivers.calls.filter((c) => c === 'on fan').length, 1, 'not sent again on top of itself');
});

test('a switch-on that answers after its switch-off was refused ends off, and the output works again', async (t) => {
  const r = await rig(t, config([output('fan')]));
  let answer = () => {};
  r.drivers.late = new Promise<void>((done) => (answer = done));
  r.drivers.hangs.add('late fan');
  void r.switchTo('fan', true);
  const off = await within(r.switchTo('fan', false), 6_000);
  assert.ok(off !== 'nothing' && !off.ok);
  const stop = await r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
  assert.deepEqual(stop.stuck, ['fan'], 'Stop all names it too');
  answer();
  await new Promise((done) => setTimeout(done, 20));
  assert.ok(r.drivers.landed.includes('on fan'), 'the late switch-on landed');
  await r.agent.tick();
  assert.equal(r.drivers.states.get('fan'), false);
  assert.deepEqual(r.agent.state.active, []);
  r.drivers.hangs.clear();
  assert.equal((await r.switchTo('fan', true)).ok, true, 'a command after Stop all works');
  assert.equal(r.drivers.states.get('fan'), true);
});

test('the hub hears at once when one of two stuck outputs is off again', async (t) => {
  const r = await rig(t, config([output('fan'), output('loop')]));
  await r.switchTo('fan', true);
  await r.switchTo('loop', true);
  r.drivers.fails.add('off fan').add('off loop');
  await r.switchTo('fan', false);
  await r.switchTo('loop', false);
  await r.agent.tick();
  const sent: (string[] | undefined)[] = [];
  const publish = r.agent['publishStatus'].bind(r.agent);
  r.agent['publishStatus'] = () => {
    sent.push(r.agent['actuators'].stuck().map((a) => a.id));
    publish();
  };
  // By way of the watchdog alone: no event of its own is recorded for a switch-off whose event sink fails.
  Object.assign(r.agent['actuators'], { emit: () => {} });
  r.drivers.fails.delete('off fan');
  await r.agent.tick();
  assert.deepEqual(sent.at(-1), ['loop']);
});

test('a pump that fails to switch on after Stop all dropped its run is no fault', async (t) => {
  const r = await rig(t, config([output('pump', 'pump_grow')]));
  let answer = () => {};
  r.drivers.late = new Promise<void>((done) => (answer = done));
  r.drivers.hangs.add('late pump');
  r.drivers.fails.add('on pump');
  await r.agent.execute({ id: 'p', kind: 'run', actuatorId: 'pump', durationMs: 100, source: 'manual' });
  await new Promise((done) => setTimeout(done, 20));
  const stop = r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
  answer();
  await stop;
  assert.deepEqual(
    r.faults().filter((f) => f.includes('did not switch on')),
    [],
  );
});

test('an output that never opens is a fault; the other settings are applied', async (t) => {
  const r = await rig(t, config([output('fan')]));
  r.drivers.hangs.add('open fan');
  const next = config([output('fan'), output('light', 'light')], [window('light', '10:00', '11:00')], { issuedAt: 2 });
  assert.notEqual(await within(r.apply(next), 8_000), 'nothing');
  assert.equal(r.drivers.states.get('light'), true);
  assert.ok(r.faults().some((f) => f.includes('fan')));
});

test('stop() closes the drivers although the hub connection no longer answers', async (t) => {
  const r = await rig(t, config([output('fan')]));
  r.agent['client']!.end(true);
  r.agent['client'] = { connected: true, publish: () => {}, endAsync: async () => {} } as never;
  assert.notEqual(await within(r.agent.stop(), 4_500), 'nothing', 'stop() settles');
  assert.equal(r.drivers.closed, true);
});

// The list a restart goes by (B-043). Each case fails without one of the calls that save it.
test('what may still be on is saved before "no tent" and before new settings take the names away', async (t) => {
  const r = await rig(t, config([output('fan')]));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('off fan');
  void r.apply(config([output('light', 'light')], [], { issuedAt: 2 }));
  await new Promise((done) => setTimeout(done, 50));
  assert.deepEqual(r.stillOn(), ['fan'], 'while the new settings are applied');

  const s = await rig(t, config([output('fan')]));
  await s.switchTo('fan', true);
  s.drivers.hangs.add('off fan');
  void s.agent['forget'](null);
  assert.deepEqual(s.stillOn(), ['fan'], 'as soon as "no tent" came');
});

test('only what would not switch off stays on the list, after new settings and after a tick', async (t) => {
  const r = await rig(t, config([output('fan'), output('loop')]));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('off fan');
  await r.apply(config([output('light', 'light')], [], { issuedAt: 2 }));
  assert.deepEqual(r.stillOn(), ['fan']);

  const s = await rig(t, config([output('fan')]));
  await s.switchTo('fan', true);
  s.drivers.hangs.add('off fan');
  await s.switchTo('fan', false);
  await s.agent.tick();
  assert.deepEqual(s.stillOn(), ['fan'], 'saved by the tick');
});

test('the list is gone once everything is off: after new settings, after "no tent" and after a restart', async (t) => {
  const r = await rig(t, config([output('fan')]));
  await r.switchTo('fan', true);
  await r.apply(config([output('light', 'light')], [], { issuedAt: 2 }));
  assert.deepEqual(r.stillOn(), []);
  await r.agent['forget'](null);
  assert.deepEqual(r.stillOn(), []);

  const s = await rig(t, config([output('light', 'light')]), [output('fan')]);
  assert.equal(s.drivers.states.get('fan'), false, 'switched off at the start');
  assert.deepEqual(s.stillOn(), []);
});

test('a time limit that runs out after stop() is only logged: the outbox is closed by then', async (t) => {
  const r = await rig(t, config([output('fan')]));
  r.drivers.hangs.add('open fan');
  const applied = r.apply(config([output('fan'), output('light', 'light')], [], { issuedAt: 2 }));
  await r.agent.stop();
  await assert.doesNotReject(applied);
  assert.notEqual(r.drivers.states.get('light'), true);
});

test('a switch-off that hangs once does not leave a pump on: the watchdog sends it again', async (t) => {
  const r = await rig(t, config([{ ...output('pump', 'pump_grow'), maxRunMs: 500 }]));
  r.drivers.hangs.add('once off pump');
  await r.agent.execute({ id: 'p', kind: 'run', actuatorId: 'pump', durationMs: 50, source: 'manual' });
  await new Promise((done) => setTimeout(done, 2_200)); // the end of the run, and its time limit
  assert.equal(r.drivers.states.get('pump'), true);
  await r.agent.tick();
  assert.equal(r.drivers.states.get('pump'), false);
  assert.deepEqual(r.agent.state.active, []);
});

for (const how of ['Stop all', 'stop()'])
  test(`${how} sends its own switch-off on top of one that hangs`, async (t) => {
    const r = await rig(t, config([output('fan')]));
    await r.switchTo('fan', true);
    r.drivers.hangs.add('once off fan');
    void r.switchTo('fan', false);
    await new Promise((done) => setTimeout(done, 20));
    if (how === 'stop()') await r.agent.stop();
    else {
      const ack = await r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
      assert.equal(ack.ok, true);
    }
    assert.equal(r.drivers.states.get('fan'), false);
  });

test('while a switch-off has not answered the output is not switched on: the old one could still land', async (t) => {
  const r = await rig(t, config([output('fan')]));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('once off fan');
  await r.switchTo('fan', false);
  await r.agent.tick();
  assert.equal(r.drivers.states.get('fan'), false);
  const before = r.drivers.calls.filter((c) => c === 'on fan').length;
  assert.equal((await r.switchTo('fan', true)).ok, false);
  assert.equal(r.drivers.calls.filter((c) => c === 'on fan').length, before);
});

test('a second switch-off that works is the last word: the first one timing out later marks nothing stuck', async (t) => {
  const r = await rig(t, config([output('fan'), output('pump', 'pump_grow')]));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('once off fan');
  void r.switchTo('fan', false);
  await new Promise((done) => setTimeout(done, 20));
  assert.equal((await r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' })).ok, true);
  await new Promise((done) => setTimeout(done, 2_200)); // past the time limit of the first
  await r.agent.tick();
  assert.deepEqual([r.agent.state.active, r.agent['actuators'].stuck()], [[], []]);
  assert.deepEqual(r.faults(), []);

  // The same for a pump that the watchdog switched off: the other pumps may run.
  r.drivers.hangs.add('once off pump');
  await r.agent.execute({ id: 'p', kind: 'run', actuatorId: 'pump', durationMs: 20, source: 'manual' });
  await new Promise((done) => setTimeout(done, 60));
  r.clock.now += 60_000; // past its cap
  await r.agent.tick();
  assert.equal(r.drivers.states.get('pump'), false);
  await new Promise((done) => setTimeout(done, 2_200));
  await r.agent.tick();
  assert.equal(r.agent['actuators'].stuckPump(), null);
  assert.equal(r.faults().length, 1, 'only that it ran past its cap');
});

test('two switch-offs that both work are recorded as one', async (t) => {
  const r = await rig(t, config([output('fan')]));
  await r.switchTo('fan', true);
  const offs = () => r.events().filter((e) => e.type === 'actuation' && e.actuation.state === 'off');
  const before = offs().length;
  r.drivers.slowOff = 50;
  await Promise.all([r.switchTo('fan', false), r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' })]);
  await new Promise((done) => setTimeout(done, 80));
  assert.equal(offs().length - before, 1);
});

test('an output whose first switch-off hangs while settings load does not hold up the others, and may be on', async (t) => {
  const r = await rig(t, config([]));
  r.drivers.hangs.add('off fan');
  const next = config([output('fan'), output('light', 'light')], [window('light', '10:00', '11:00')], { issuedAt: 2 });
  assert.notEqual(await within(r.apply(next), 6_000), 'nothing');
  assert.equal(r.drivers.states.get('light'), true);
  assert.deepEqual(
    r.agent['actuators'].stuck().map((a) => a.id),
    ['fan'],
  );
});

// B-056: a probe must not hold up an output, whatever its port does.
test('a tent set to off while a probe never closes switches its outputs off, and a fault names the probe', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air')] }));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('close air');
  void r.apply(config([output('fan'), output('light', 'light')], [], { issuedAt: 2 }));
  await new Promise((done) => setTimeout(done, 20));
  const off = config([output('fan'), output('light', 'light')], [], { issuedAt: 3, mode: 'off' });
  assert.notEqual(await within(r.apply(off), 1_000), 'nothing', 'off does not wait for the port');
  assert.equal(r.drivers.states.get('fan'), false);
  assert.deepEqual([r.agent.state.config?.mode, r.agent.state.active], ['off', []]);
  await new Promise((done) => setTimeout(done, 5_200));
  assert.equal(r.faults().filter((f) => f.startsWith('probe air')).length, 1, 'one fault names the probe');
});

test('settings that change the hardware and set the tent to off do not wait for a probe', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air')] }));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('close air').add('open water');
  const off = config([output('fan')], [], { issuedAt: 2, mode: 'off', probes: [probe('water')] });
  assert.notEqual(await within(r.apply(off), 1_000), 'nothing');
  assert.equal(r.drivers.states.get('fan'), false);
});

test('Stop all is answered while a probe never closes', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air')] }));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('close air');
  void r.apply(config([output('fan'), output('light', 'light')], [], { issuedAt: 2 }));
  const ack = await within(r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' }), 1_000);
  assert.ok(ack !== 'nothing', 'answered');
  assert.equal(ack.ok, true);
  assert.equal(r.drivers.states.get('fan'), false);
});

test('new settings are applied while a probe never closes and another never opens; the other probes are read', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air'), probe('old')] }));
  r.drivers.hangs.add('close air').add('open water');
  const next = config([output('light', 'light')], [window('light', '10:00', '11:00')], {
    issuedAt: 2,
    probes: [probe('water'), probe('new')],
  });
  assert.notEqual(await within(r.apply(next), 1_000), 'nothing');
  assert.equal(r.drivers.states.get('light'), true);
  // A reading waits for its probe, and gets the one of the new settings.
  const read = await within(r.agent.execute({ id: 'n', kind: 'read', probeId: 'new', raw: false }), 12_000);
  assert.ok(read !== 'nothing' && read.ok, JSON.stringify(read));
  assert.deepEqual(r.drivers.closedPorts, ['old'], 'the other port was closed');
  const named = (id: string) => r.faults().filter((f) => f.startsWith(`probe ${id}`)).length;
  assert.deepEqual([named('air'), named('water')], [1, 1]);
});

test('"no tent" is confirmed while a probe never closes', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air')] }));
  await r.switchTo('fan', true);
  r.drivers.hangs.add('close air');
  assert.notEqual(await within(r.agent['forget']('h'), 1_000), 'nothing');
  assert.equal(r.agent['hash'], 'h');
  assert.equal(r.drivers.states.get('fan'), false);
});

for (const [how, fault] of [
  ['a port that fails at once when it is closed', null],
  ['a fault that cannot be saved while a port is closed', 'close'],
  ['a fault that cannot be saved while a probe is opened', 'open'],
] as const)
  test(`${how} stops neither the other probes nor the next settings`, async (t) => {
    const r = await rig(t, config([output('fan')], [], { probes: [probe('air'), probe('old')] }));
    await r.agent.execute({ id: 'o', kind: 'read', probeId: 'old', raw: false });
    const outbox = r.agent['outbox'];
    const push = outbox.push.bind(outbox);
    let refused = 0;
    if (fault)
      outbox.push = (e) => {
        if (e.type === 'fault' && !refused++) throw new Error('database or disk is full');
        return push(e);
      };
    if (fault === 'open') r.drivers.fails.add('open water');
    else if (fault === 'close') r.drivers.hangs.add('close air');
    else r.drivers.fails.add('close air');
    const next = config([output('light', 'light')], [], { issuedAt: 2, probes: [probe('water'), probe('new')] });
    await r.apply(next);
    const read = (probeId: string) => r.agent.execute({ id: probeId, kind: 'read', probeId, raw: false });
    assert.equal((await read('new')).ok, true, 'the other probe is opened');
    assert.equal(refused, fault ? 1 : 0);
    assert.ok(r.drivers.closedPorts.includes('old'), 'the other port is closed');
    await r.apply(config([output('light', 'light')], [], { issuedAt: 3, probes: [probe('last')] }));
    assert.equal((await read('last')).ok, true, 'and so is one of the next settings');
    assert.equal((await r.switchTo('light', true)).ok, true);
    assert.equal(r.drivers.states.get('light'), true);
  });

test('probes of settings that newer ones replaced meanwhile are not opened; a reading gets the newest', async (t) => {
  const r = await rig(t, config([output('fan')], [], { probes: [probe('air')] }));
  await r.agent.execute({ id: 'a', kind: 'read', probeId: 'air', raw: false });
  r.drivers.hangs.add('close air');
  void r.apply(config([output('fan')], [], { issuedAt: 2, probes: [probe('air'), probe('between')] }));
  await new Promise((done) => setTimeout(done, 20));
  const read = r.agent['read']('newest').then(
    () => 'read',
    (err: Error) => err.message,
  );
  void r.apply(config([output('fan')], [], { issuedAt: 3, probes: [probe('newest')] }));
  assert.equal(await read, 'read');
  assert.ok(!r.drivers.calls.includes('open between'));
});

// B-056-T02: off and Stop all reach every output that answers at once, whatever the others do.
const silentOpen = ['a', 'b', 'c'];
const slowSettings = (more: Partial<AgentConfig> = {}, schedules: Schedule[] = []) =>
  config([output('fan'), output('light', 'light'), ...silentOpen.map((id) => output(id))], schedules, {
    issuedAt: 2,
    ...more,
  });
/** A fan and a light that are on, then outputs that never open. */
async function twoOn(t: TestContext) {
  const r = await rig(t, config([output('fan'), output('light', 'light')]));
  await r.switchTo('fan', true);
  await r.switchTo('light', true);
  for (const id of silentOpen) r.drivers.hangs.add(`open ${id}`);
  const since = r.drivers.calls.length;
  const soon = () => new Promise((done) => setTimeout(done, 100));
  return { ...r, soon, sent: (call: string) => r.drivers.calls.slice(since).includes(call) };
}

test('off switches everything off at once although outputs of the same settings never open', async (t) => {
  const r = await twoOn(t);
  void r.apply(slowSettings({ mode: 'off' }));
  await r.soon();
  assert.deepEqual([r.sent('off fan'), r.sent('off light'), r.agent.state.active], [true, true, []]);
});

test('off comes at once while earlier settings are still being applied, and nothing goes on after it', async (t) => {
  const r = await twoOn(t);
  const before = r.apply(slowSettings({}, [window('fan', '09:00', '11:00'), window('light', '09:00', '11:00')]));
  const byHand = r.switchTo('fan', true);
  const off = r.apply(slowSettings({ issuedAt: 3, mode: 'off' }));
  await r.soon();
  assert.deepEqual([r.sent('off fan'), r.sent('off light'), r.agent.state.active], [true, true, []]);
  r.clock.now += 60_000;
  await r.agent.tick();
  await Promise.all([before, byHand, off]);
  await r.agent.tick();
  assert.deepEqual([r.sent('on fan'), r.sent('on light'), r.agent.state.active], [false, false, []]);
  // And back to normal the windows act again.
  await r.apply(slowSettings({ issuedAt: 4 }, [window('fan', '09:00', '11:00'), window('light', '09:00', '11:00')]));
  assert.deepEqual(r.agent.state.active, ['fan', 'light']);
});

test('silent switches off all but the lights at once although other outputs never open', async (t) => {
  const r = await twoOn(t);
  void r.apply(slowSettings());
  void r.apply(slowSettings({ issuedAt: 3, mode: 'silent' }));
  await r.soon();
  assert.deepEqual([r.sent('off fan'), r.sent('off light'), r.agent.state.active], [true, false, ['light']]);
});

test('a tick that waits for an output switches nothing on after off came', async (t) => {
  const both = [window('fan', '10:01', '11:00'), window('light', '10:01', '11:00')];
  const r = await rig(t, config([output('fan'), output('light', 'light')], both));
  r.drivers.hangs.add('on fan');
  r.clock.now += 60_000;
  const tick = r.agent.tick();
  await new Promise((done) => setTimeout(done, 20));
  await r.apply(config([output('fan'), output('light', 'light')], both, { issuedAt: 2, mode: 'off' }));
  await tick;
  assert.equal(r.drivers.states.get('light'), false);
  assert.ok(!r.drivers.calls.includes('on light'));
});

test('Stop all switches off at once and is answered in time although three outputs never open', async (t) => {
  const r = await twoOn(t);
  void r.apply(slowSettings());
  const ack = within(r.agent.execute({ id: 's', kind: 'stop_all', source: 'manual' }), 9_000);
  await r.soon();
  assert.deepEqual([r.sent('off fan'), r.sent('off light'), r.agent.state.active], [true, true, []]);
  const answer = await ack;
  assert.ok(answer !== 'nothing' && answer.ok, 'answered');
});

test('loading outputs sends every first switch-off at once, whatever the others do', async (t) => {
  const r = await rig(t, config([]));
  for (const id of silentOpen) r.drivers.hangs.add(`off ${id}`);
  void r.apply(
    config(
      [...silentOpen, 'last'].map((id) => output(id)),
      [],
      { issuedAt: 2 },
    ),
  );
  await new Promise((done) => setTimeout(done, 100));
  assert.ok(r.drivers.calls.includes('off last'));
});
