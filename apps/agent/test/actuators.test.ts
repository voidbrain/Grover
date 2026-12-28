import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Actuation, Actuator } from '@grover/contracts';
import { Actuators } from '../src/actuators.ts';

const pump = (id: string, maxRunMs = 200): Actuator => ({
  id,
  roomId: 'r',
  potId: null,
  kind: 'pump_grow',
  name: id,
  enabled: true,
  binding: { driver: 'mock' },
  maxRunMs,
  mlPerSecond: 1,
});
const light: Actuator = {
  id: 'light',
  roomId: 'r',
  potId: null,
  kind: 'light',
  name: 'light',
  enabled: true,
  binding: { driver: 'mock' },
  maxRunMs: 0,
  mlPerSecond: null,
};

function rig() {
  const events: Actuation[] = [];
  const pins = new Map<string, boolean>();
  const acts = new Actuators((a) => events.push(a));
  const driver = (id: string) => ({ set: async (on: boolean) => void pins.set(id, on) });
  return {
    events,
    pins,
    acts,
    load: (list: Actuator[]) => acts.load(list.map((actuator) => ({ actuator, driver: driver(actuator.id) }))),
  };
}

test('a run is clamped to the pump cap and switches off on its own', async () => {
  const { acts, events, pins, load } = rig();
  await load([pump('a', 50)]);
  const { durationMs, done } = acts.run('a', 10_000, 'manual');
  assert.equal(durationMs, 50);
  await done;
  assert.equal(pins.get('a'), false);
  assert.deepEqual(
    events.map((e) => e.state),
    ['on', 'off'],
  );
  assert.ok(events[1]!.ranMs! >= 45 && events[1]!.ranMs! < 1000);
});

test('pumps run one at a time', async () => {
  const { acts, pins, load } = rig();
  await load([pump('a', 60), pump('b', 60)]);
  const a = acts.run('a', 60, 'manual');
  const b = acts.run('b', 60, 'manual');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(pins.get('a'), true);
  assert.equal(pins.get('b'), false);
  await a.done;
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pins.get('b'), true);
  await b.done;
});

// Requirement changed on 2026-11-24 (review of #15-#17, finding 1): Stop all is an emergency stop, so runs still
// waiting in the queue are dropped, not started once the queue frees up. The queue still settles every waiter.
test('stop drops queued runs: nothing switches on after Stop all', async () => {
  const { acts, pins, load, events } = rig();
  await load([pump('a', 10_000), pump('b', 400)]);
  const a = acts.run('a', 10_000, 'manual');
  const b = acts.run('b', 400, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await acts.allOff('manual');
  assert.equal(await a.done, true, 'a ran (and was stopped)');
  assert.equal(await b.done, false, 'b never started');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(pins.get('b'), false);
  assert.ok(!events.some((e) => e.actuatorId === 'b'), 'no event for b at all');
});

test('a stop that arrives while a relay is still switching on wins', async () => {
  const events: Actuation[] = [];
  const acts = new Actuators((a) => events.push(a));
  let pin = false;
  // set(true) takes 50 ms, like pinctrl spawning a process.
  const slow = {
    set: async (on: boolean) => {
      if (on) await new Promise((r) => setTimeout(r, 50));
      pin = on;
    },
  };
  await acts.load([{ actuator: pump('a', 10_000), driver: slow }]);
  const run = acts.run('a', 5_000, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await acts.allOff('manual');
  assert.equal(await run.done, false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(pin, false, 'the relay is off once set(true) returns');
  assert.deepEqual(acts.active(), []);
});

// B-049: a switch-off of one output that arrived while its relay was still switching on wrote nothing and was lost.
/** Drivers whose set(true) takes 50 ms. */
function slowRig() {
  const events: Actuation[] = [];
  const pins = new Map<string, boolean>();
  const acts = new Actuators((a) => events.push(a));
  const driver = (id: string) => ({
    set: async (on: boolean) => {
      if (on) await new Promise((r) => setTimeout(r, 50));
      pins.set(id, on);
    },
  });
  return {
    events,
    pins,
    acts,
    load: (list: Actuator[]) => acts.load(list.map((actuator) => ({ actuator, driver: driver(actuator.id) }))),
  };
}

test('a switch-off that arrives while the output is still switching on wins', async () => {
  const { acts, events, pins, load } = slowRig();
  await load([light]);
  const on = acts.switch('light', true, 'schedule');
  await new Promise((r) => setTimeout(r, 10));
  await acts.switch('light', false, 'manual');
  assert.equal(pins.get('light'), false, 'off once the switch-off is answered');
  await on;
  assert.equal(pins.get('light'), false, 'and it stays off');
  assert.deepEqual(acts.active(), []);
  assert.equal(events.at(-1)?.state, 'off');
});

test('on, off, on while the output is still switching on: the last command wins', async () => {
  const { acts, pins, load } = slowRig();
  await load([light]);
  const first = acts.switch('light', true, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  const off = acts.switch('light', false, 'manual');
  const last = acts.switch('light', true, 'manual');
  await Promise.all([first, off, last]);
  assert.equal(pins.get('light'), true);
  assert.deepEqual(acts.active(), ['light']);
});

test('Stop all still wins over a switch-on waiting behind a switch-off', async () => {
  const { acts, pins, load } = slowRig();
  await load([light]);
  const all = [
    acts.switch('light', true, 'manual'),
    acts.switch('light', false, 'manual'),
    acts.switch('light', true, 'manual'),
  ];
  await new Promise((r) => setTimeout(r, 10));
  await acts.allOff('manual');
  await Promise.allSettled(all);
  assert.equal(pins.get('light'), false);
  assert.deepEqual(acts.active(), []);
});

test('a pump switched off while its relay is still switching on stops, and the next pump waits until it is off', async () => {
  const { acts, pins, load } = slowRig();
  await load([pump('a', 10_000), pump('b', 100)]);
  const a = acts.run('a', 5_000, 'manual');
  const b = acts.run('b', 20, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await acts.switch('a', false, 'manual');
  assert.equal(pins.get('a'), false, 'off once the switch-off is answered');
  assert.notEqual(pins.get('b'), true, 'b did not start while a was switching on');
  await a.done;
  assert.equal(await b.done, true);
  assert.equal(pins.get('a'), false, 'a stays off');
  assert.deepEqual(acts.active(), []);
});

test('a refused switch-on of a running pump leaves its end in place (B-053)', async () => {
  const { acts, pins, load } = rig();
  await load([pump('a', 10_000)]);
  const { done } = acts.run('a', 100, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await assert.rejects(acts.switch('a', true, 'manual'), /use a bounded run/);
  await Promise.race([done, new Promise((r) => setTimeout(r, 1_000))]);
  assert.equal(pins.get('a'), false);
  await acts.allOff('manual');
});

test('a hand switch given while a timed run is still switching on is not ended by that run (B-053, B-049)', async () => {
  const { acts, pins, load } = slowRig();
  await load([light]);
  const timed = acts.switch('light', true, 'schedule', null, 100);
  await new Promise((r) => setTimeout(r, 10));
  await acts.switch('light', true, 'manual');
  await timed;
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(pins.get('light'), true);
});

test('a pump without a cap does not run', async () => {
  const { acts, load } = rig();
  await load([pump('a', 0)]);
  assert.throws(() => acts.run('a', 86_400_000, 'manual'), /no run cap/);
});

test('a switch-off that fails stays "on" and the watchdog keeps trying', async () => {
  const events: Actuation[] = [];
  const acts = new Actuators((a) => events.push(a));
  let fail = true;
  let pin = false;
  const flaky = {
    set: async (on: boolean) => {
      if (!on && fail) throw new Error('i2c error');
      pin = on;
    },
  };
  await acts.load([{ actuator: light, driver: flaky }]).catch(() => {});
  fail = false;
  await acts.switch('light', true, 'manual');
  fail = true;
  await acts.switch('light', false, 'manual');
  assert.equal(pin, true);
  assert.deepEqual(acts.active(), ['light'], 'still reported on');
  fail = false;
  await acts.watchdog();
  assert.equal(pin, false);
  assert.deepEqual(acts.active(), []);
  assert.equal(events.at(-1)!.state, 'off');
});

// B-047: a hardware settings change forgot an output that would not switch off, so it read as off.
test('an output that fails to switch off stays reported on across a reload, until a switch-off works', async () => {
  const events: Actuation[] = [];
  const acts = new Actuators((a) => events.push(a));
  let fail = false;
  let pin = false;
  const flaky = {
    set: async (on: boolean) => {
      if (!on && fail) throw new Error('i2c error');
      pin = on;
    },
  };
  await acts.load([{ actuator: light, driver: flaky }]);
  await acts.switch('light', true, 'manual');
  fail = true;
  await acts.load([{ actuator: light, driver: flaky }]);
  assert.deepEqual(acts.active(), ['light'], 'still reported on');
  assert.deepEqual(await acts.watchdog(), [], 'the watchdog names only what it switched off');
  fail = false;
  assert.deepEqual(await acts.watchdog(), ['light']);
  assert.equal(pin, false);
  assert.equal(events.at(-1)!.state, 'off');
});

test('pumps cannot be switched on; switches can', async () => {
  const { acts, pins, load } = rig();
  await load([pump('a'), light]);
  await assert.rejects(acts.switch('a', true, 'manual'), /bounded run/);
  await acts.switch('light', true, 'manual');
  assert.equal(pins.get('light'), true);
  assert.throws(() => acts.run('light', 100, 'manual'), /not a pump/);
});

test('reloading the config turns everything off and drops queued runs', async () => {
  const { acts, pins, load } = rig();
  await load([pump('a', 10_000), pump('b', 10_000), light]);
  await acts.switch('light', true, 'manual');
  const a = acts.run('a', 10_000, 'manual');
  const b = acts.run('b', 10_000, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await load([pump('a'), pump('b'), light]);
  await a.done;
  await b.done;
  assert.equal(pins.get('light'), false);
  assert.equal(pins.get('b'), false, 'queued run on the old config never started');
});

test('the watchdog forces off a pump past its cap', async () => {
  let now = 0;
  const events: Actuation[] = [];
  const acts = new Actuators(
    (a) => events.push(a),
    () => now,
  );
  let pin = false;
  await acts.load([{ actuator: pump('a', 100), driver: { set: async (on) => void (pin = on) } }]);
  acts.run('a', 100, 'manual');
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(pin, true);
  now = 5_000; // the clock moved on but the timer did not fire yet
  assert.deepEqual(await acts.watchdog(), ['a']);
  assert.equal(pin, false);
  assert.equal(events.at(-1)!.source, 'safety');
});

test('a pump whose relay will not switch off: its run settles, and no other pump runs until it does', async () => {
  const acts = new Actuators(() => {});
  let failOff = false;
  const pins = new Map<string, boolean>();
  const driver = (id: string) => ({
    set: async (on: boolean) => {
      if (!on && failOff && id === 'a') throw new Error('i2c error');
      pins.set(id, on);
    },
  });
  await acts.load([pump('a', 40), pump('b', 40)].map((actuator) => ({ actuator, driver: driver(actuator.id) })));
  const a = acts.run('a', 40, 'manual');
  failOff = true;
  assert.equal(await a.done, false, 'settles instead of hanging');
  assert.equal(pins.get('a'), true, 'the relay is stuck on');
  assert.throws(() => acts.run('b', 40, 'manual'), /failed to switch off/);
  failOff = false;
  await acts.watchdog();
  assert.equal(pins.get('a'), false);
  assert.equal(await acts.run('b', 40, 'manual').done, true, 'pumps run again once it is off');
});

// B-005: clicking Run again while the pump ran queued another run (the request ends when the run is queued).
test('a pump that is running or waiting cannot be queued again; after it ends it can', async () => {
  const { acts, load } = rig();
  await load([pump('a', 60), pump('b', 60)]);
  const first = acts.run('a', 60, 'manual');
  assert.throws(() => acts.run('a', 60, 'manual'), /already (running|waiting)/);
  const queued = acts.run('b', 60, 'manual');
  assert.throws(() => acts.run('b', 60, 'manual'), /already waiting/, 'waiting behind a counts too');
  assert.equal(await first.done, true);
  assert.equal(await queued.done, true);
  assert.equal(await acts.run('a', 30, 'manual').done, true, 'free again');
});

test('a pump switched off while its run waits behind another pump does not start; the other runs keep their turn (B-049)', async () => {
  const { acts, pins, load, events } = rig();
  await load([pump('a', 60), pump('b', 60), pump('c', 60)]);
  const a = acts.run('a', 60, 'manual');
  const b = acts.run('b', 60, 'manual');
  const c = acts.run('c', 60, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  await acts.switch('b', false, 'manual');
  assert.deepEqual(await Promise.all([a.done, b.done, c.done]), [true, false, true]);
  assert.ok(!events.some((e) => e.actuatorId === 'b'), 'no event for b at all');
  assert.equal(pins.get('b'), false);
});

test('a pump switched off while it waits can be queued again, and only the new run starts (B-049)', async () => {
  const { acts, load, events } = rig();
  await load([pump('a', 60), pump('b', 60), pump('c', 60)]);
  void acts.run('a', 60, 'manual');
  const dropped = acts.run('b', 60, 'manual', 'old');
  void acts.run('c', 60, 'manual');
  await acts.switch('b', false, 'manual');
  const again = acts.run('b', 20, 'manual', 'new');
  assert.equal(await dropped.done, false);
  assert.throws(() => acts.run('b', 20, 'manual'), /already waiting/, 'the new run still waits behind c');
  assert.equal(await again.done, true);
  assert.deepEqual(
    events.filter((e) => e.actuatorId === 'b' && e.state === 'on').map((e) => e.commandId),
    ['new'],
  );
  assert.equal(await acts.run('b', 20, 'manual').done, true, 'free again');
});

// B-007 (approved by the owner on 2026-11-24): a switch-on that fails may have reached the relay.
test('a failed switch-on is switched off again; if that fails too, the pump counts as stuck until off works', async () => {
  const r = rig();
  let failOn = true;
  let failOff = false;
  const pins = new Map<string, boolean>();
  const driver = (id: string) => ({
    set: async (on: boolean) => {
      if (on) {
        pins.set(id, true); // the write reached the chip…
        if (failOn) throw new Error('i2c write failed'); // …but reported an error
      } else {
        if (failOff) throw new Error('i2c write failed');
        pins.set(id, false);
      }
    },
  });
  await r.acts.load([
    { actuator: pump('a', 1000), driver: driver('a') },
    { actuator: pump('b', 1000), driver: driver('b') },
  ]);
  failOff = true;
  const { done } = r.acts.run('a', 500, 'manual');
  assert.equal(await done, false, 'the run did not happen cleanly');
  assert.equal(r.acts.isOn('a'), true, 'reported on: the pump may be running');
  assert.equal(r.acts.stuckPump(), 'a');
  assert.throws(() => r.acts.run('b', 100, 'manual'), /a failed to switch off/, 'no other pump runs meanwhile');
  failOff = false;
  assert.deepEqual(await r.acts.watchdog(), ['a'], 'the watchdog retries off');
  assert.equal(pins.get('a'), false);
  assert.equal(r.acts.stuckPump(), null);
  assert.equal(r.acts.isOn('a'), false);

  // A failed switch-on whose switch-off works: off, not stuck, the run reported as not done.
  failOn = true;
  const second = r.acts.run('b', 100, 'manual');
  assert.equal(await second.done, false);
  assert.equal(pins.get('b'), false, 'switched off again');
  assert.equal(r.acts.stuckPump(), null);
  failOn = false;
});

// Review of #32: a stuck switch and the events of a failed switch-on.
test('switching on a switch marked stuck really switches it on; the off after a failed switch-on reports no run time', async () => {
  const events: Actuation[] = [];
  const acts = new Actuators((a) => events.push(a));
  let fail = false;
  const pins = new Map<string, boolean>();
  const driver = (id: string) => ({
    set: async (on: boolean) => {
      if (fail) throw new Error('i2c write failed');
      pins.set(id, on);
    },
  });
  await acts.load([
    { actuator: light, driver: driver('light') },
    { actuator: pump('a', 1000), driver: driver('a') },
  ]);
  fail = true;
  await assert.rejects(acts.switch('light', true, 'manual'));
  assert.equal(acts.isOn('light'), true, 'stuck: may be on');
  fail = false;
  await acts.switch('light', true, 'manual');
  assert.equal(pins.get('light'), true, 'the driver was asked to switch on');
  assert.ok(
    events.some((e) => e.actuatorId === 'light' && e.state === 'on'),
    'an on event',
  );
  assert.equal(acts.stuckPump(), null);

  fail = true;
  const { done } = acts.run('a', 500, 'manual');
  await done;
  fail = false;
  await acts.watchdog();
  const off = events.filter((e) => e.actuatorId === 'a' && e.state === 'off');
  assert.equal(off.length, 1);
  assert.equal(off[0]!.ranMs, null, 'it may never have run: no run time');
});

// B-035: the outbox insert behind emit can throw (SD card full or failing). Switching off must not depend on it.
test('an emit that throws on switch-off: Stop all still switches every slot off, settles every run and reports a fault', async () => {
  const faults: string[] = [];
  const acts = new Actuators(
    (a) => {
      if (a.state === 'off') throw new Error('database or disk is full');
    },
    Date.now,
    (message: string) => faults.push(message),
  );
  const pins = new Map<string, boolean>();
  const driver = (id: string) => ({ set: async (on: boolean) => void pins.set(id, on) });
  const fan: Actuator = { ...light, id: 'fan', kind: 'fan', name: 'fan' };
  await acts.load(
    [light, fan, pump('a', 10_000), pump('b', 10_000)].map((actuator) => ({
      actuator,
      driver: driver(actuator.id),
    })),
  );
  await acts.switch('light', true, 'manual');
  await acts.switch('fan', true, 'manual');
  const a = acts.run('a', 10_000, 'manual');
  const b = acts.run('b', 10_000, 'manual');
  await new Promise((r) => setTimeout(r, 10));

  const within = <T>(p: Promise<T>, what: string): Promise<T> =>
    Promise.race([
      p,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${what} never settled`)), 500)),
    ]);
  await within(acts.allOff('manual'), 'allOff');
  assert.equal(await within(a.done, 'the running pump'), true, 'a ran, and was stopped');
  assert.equal(await within(b.done, 'the queued pump'), false, 'b never started');
  for (const id of ['light', 'fan', 'a', 'b']) assert.notEqual(pins.get(id), true, `${id} is off`);
  assert.deepEqual(acts.active(), []);
  assert.ok(faults.length > 0 && faults.every((m) => /disk is full/.test(m)), 'the failure is reported as a fault');
});

test('an output that hangs while switching off does not keep the others on (B-043, review of #211)', async () => {
  const pins = new Map<string, boolean>();
  const acts = new Actuators(() => {});
  const fan = { ...light, id: 'fan', kind: 'fan' as const };
  await acts.load(
    [light, fan, pump('a', 10_000)].map((actuator) => ({
      actuator,
      driver: {
        set: (on: boolean) => {
          if (actuator.id === 'light' && !on && pins.get('light')) return new Promise<void>(() => {});
          pins.set(actuator.id, on);
          return Promise.resolve();
        },
      },
    })),
  );
  await acts.switch('light', true, 'manual');
  await acts.switch('fan', true, 'manual');
  void acts.run('a', 10_000, 'manual');
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(acts.active(), ['light', 'fan', 'a']);
  void acts.allOff('safety');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pins.get('fan'), false);
  assert.equal(pins.get('a'), false);
  assert.deepEqual(acts.active(), ['light'], 'what hangs stays reported on');
});

/** Outputs whose switch-off fails while `broken` is set. */
function brokenRig() {
  const pins = new Map<string, boolean>();
  const state = { broken: false };
  const acts = new Actuators(() => {});
  const entry = (actuator: Actuator) => ({
    actuator,
    driver: {
      set: async (on: boolean) => {
        if (state.broken && !on) throw new Error('no answer');
        pins.set(actuator.id, on);
      },
    },
  });
  return { pins, state, acts, load: (list: Actuator[]) => acts.load(list.map(entry)) };
}

test('new settings do not forget an output that would not switch off: renamed or removed (B-043)', async () => {
  for (const after of [[{ ...pump('a'), name: 'renamed' }, pump('b')], [pump('b')]]) {
    const { pins, state, acts, load } = brokenRig();
    await load([pump('a', 20), pump('b')]);
    state.broken = true;
    await acts.run('a', 20, 'manual').done;
    await load(after);
    assert.deepEqual(acts.active().includes('a'), true, 'reported as on');
    assert.throws(() => acts.run('b', 20, 'manual'), /a failed to switch off/);
    state.broken = false;
    await acts.watchdog();
    assert.equal(pins.get('a'), false);
    assert.deepEqual(acts.active(), []);
  }
});

test('a pin that new settings use again is left to them, or "off" for the old wiring could switch it on (B-043)', async () => {
  const relay = (id: string, activeLow: boolean): Actuator => ({
    ...light,
    id,
    binding: { driver: 'gpio', pin: 17, activeLow },
  });
  const { pins, state, acts, load } = brokenRig();
  await load([relay('old', false)]);
  await acts.switch('old', true, 'manual');
  state.broken = true;
  await load([relay('new', true)]);
  assert.deepEqual(acts.active(), ['old'], 'reported under the name it was switched on by');
  state.broken = false;
  await acts.watchdog();
  assert.equal(pins.get('new'), false);
  assert.equal(pins.get('old'), true, 'nothing written for the old wiring');
  assert.deepEqual(acts.active(), []);
});

test('an output whose first switch-off fails while settings load is not taken for off (B-048)', async () => {
  const { pins, state, acts, load } = brokenRig();
  state.broken = true;
  await load([light]);
  assert.deepEqual(acts.active(), ['light']);
  state.broken = false;
  assert.deepEqual(await acts.watchdog(), ['light']);
  assert.equal(pins.get('light'), false);
});
