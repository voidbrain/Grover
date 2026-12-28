import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Actuation, Actuator, ActuatorBinding } from '@grover/contracts';
import { Actuators } from '../src/actuators.ts';

// B-048: a settings change must not forget an output that failed to switch off.

const gpio = (pin: number, activeLow = false): ActuatorBinding => ({ driver: 'gpio', pin, activeLow });
const make = (id: string, kind: Actuator['kind'], binding: ActuatorBinding, name = id): Actuator => ({
  id,
  roomId: 'r',
  potId: null,
  kind,
  name,
  enabled: true,
  binding,
  maxRunMs: kind.startsWith('pump') ? 20 : 0,
  mlPerSecond: null,
});

/** Pins with their electrical level; a pin in `broken` refuses every write that would switch it off. */
function rig() {
  const events: Actuation[] = [];
  const high = new Map<number, boolean>();
  const broken = new Set<number>();
  const offWrites: string[] = [];
  const acts = new Actuators((a) => events.push(a));
  const driver = (a: Actuator) => ({
    set: async (on: boolean) => {
      const b = a.binding;
      const pins =
        b.driver === 'gpio'
          ? [{ pin: b.pin, level: on !== b.activeLow }]
          : b.driver === 'l298n'
            ? [
                { pin: b.in2, level: false },
                { pin: b.in1, level: on },
              ]
            : [];
      if (!on) offWrites.push(a.name);
      let failed = false;
      for (const { pin, level } of pins)
        if (!on && broken.has(pin)) failed = true;
        else high.set(pin, level);
      if (failed) throw new Error('i2c error');
    },
  });
  return {
    acts,
    events,
    high,
    broken,
    offWrites,
    load: (...list: Actuator[]) => acts.load(list.map((actuator) => ({ actuator, driver: driver(actuator) }))),
  };
}

const other = make('b', 'pump_micro', gpio(9));

/** Pump `a` on pin 5, stuck on after its run. */
async function stuckPumpRig(a = make('a', 'pump_grow', gpio(5))) {
  const r = rig();
  await r.load(a, other);
  r.broken.add(5);
  assert.equal(await r.acts.run('a', 20, 'manual').done, false);
  assert.equal(r.acts.stuckPump(), 'a');
  return r;
}

test('a stuck pump that is renamed stays reported on, is retried on every tick and blocks the pumps until it is off', async () => {
  const r = await stuckPumpRig();
  await r.load(make('a', 'pump_grow', gpio(5), 'renamed'), other);
  assert.deepEqual(r.acts.active(), ['a']);
  assert.equal(r.acts.stuckPump(), 'a');
  assert.equal(r.acts.isStuck('a'), true);
  for (const id of ['a', 'b']) assert.throws(() => r.acts.run(id, 20, 'manual'), /a failed to switch off/);
  for (let tick = 0; tick < 2; tick++) {
    const before = r.offWrites.length;
    assert.deepEqual(await r.acts.watchdog(), [], 'it names only what it switched off (B-047)');
    assert.ok(r.offWrites.length > before, 'the relay was asked again');
    assert.deepEqual(r.acts.active(), ['a'], 'still reported on');
  }
  r.broken.clear();
  await r.acts.watchdog();
  assert.equal(r.high.get(5), false);
  assert.deepEqual(r.acts.active(), []);
  assert.equal(r.acts.stuckPump(), null);
  assert.deepEqual([r.events.at(-1)!.actuatorId, r.events.at(-1)!.state], ['a', 'off']);
  assert.deepEqual(await r.acts.watchdog(), [], 'nothing left to retry');
  assert.equal(await r.acts.run('b', 20, 'manual').done, true, 'pumps run again');
});

test('a stuck fan removed from the settings is retried through two settings changes until it is off', async () => {
  const r = rig();
  await r.load(make('fan', 'fan', gpio(5)), other);
  await r.acts.switch('fan', true, 'manual');
  r.broken.add(5);
  await r.load(other);
  await r.load(make('b', 'pump_micro', gpio(9), 'renamed'));
  assert.deepEqual(r.acts.active(), ['fan']);
  assert.equal(r.acts.has('fan'), false, 'it cannot be commanded any more');
  r.broken.clear();
  assert.deepEqual(await r.acts.watchdog(), ['fan']);
  assert.equal(r.high.get(5), false);
  assert.deepEqual(r.acts.active(), []);
});

test('a stuck pump removed from the settings blocks the other pumps, and Stop all retries it', async () => {
  const r = await stuckPumpRig();
  await r.load(other);
  assert.throws(() => r.acts.run('b', 20, 'manual'), /a failed to switch off/);
  r.broken.clear();
  await r.acts.allOff('manual');
  assert.equal(r.high.get(5), false);
  assert.equal(await r.acts.run('b', 20, 'manual').done, true);
});

test('a stuck pump that is rewired is switched off on its old pin', async () => {
  const r = await stuckPumpRig();
  await r.load(make('a', 'pump_grow', gpio(6)), other);
  assert.deepEqual(r.acts.active(), ['a']);
  assert.throws(() => r.acts.run('a', 20, 'manual'), /a failed to switch off/);
  r.broken.clear();
  await r.acts.watchdog();
  assert.equal(r.high.get(5), false, 'the old pin');
  assert.equal(await r.acts.run('a', 20, 'manual').done, true, 'runs on the new pin');
});

test('a pin taken over by another actuator: it stays off until the stuck one is off, at its own off level', async () => {
  const r = await stuckPumpRig();
  await r.load(make('fan', 'fan', gpio(5, true)), other);
  assert.deepEqual(r.acts.active(), ['a']);
  await assert.rejects(r.acts.switch('fan', true, 'manual'), /a failed to switch off/);
  assert.throws(() => r.acts.run('b', 20, 'manual'), /a failed to switch off/, 'the pump may still be running');
  r.broken.clear();
  await r.acts.watchdog();
  assert.equal(r.high.get(5), true, 'the active-low off level, not the old one');
  await r.acts.switch('fan', true, 'manual');
  await r.acts.watchdog();
  assert.equal(r.high.get(5), false, 'on, and no late retry switches it off');
  assert.deepEqual(r.acts.active(), ['fan']);
});

test('a bridge pump that shares only one pin with the new settings has its other pins switched off too', async () => {
  const bridge: ActuatorBinding = { driver: 'l298n', i2cBus: 1, i2cAddress: 32, in1: 5, in2: 6, enable: null };
  const r = await stuckPumpRig(make('a', 'pump_grow', bridge));
  await r.load(make('fan', 'fan', { driver: 'l298n', i2cBus: 1, i2cAddress: 32, in1: 6, in2: 7, enable: null }));
  await assert.rejects(r.acts.switch('fan', true, 'manual'), /a failed to switch off/);
  r.broken.clear();
  await r.acts.watchdog();
  assert.equal(r.high.get(5), false);
  assert.deepEqual(r.acts.active(), []);
  await r.acts.switch('fan', true, 'manual');
  assert.equal(r.high.get(6), true);
});

test('a relay still switching on during a settings change that then will not switch off is kept too', async () => {
  const acts = new Actuators(() => {});
  let pin = false;
  let fail = false;
  const slow = {
    set: async (on: boolean) => {
      if (on) await new Promise((r) => setTimeout(r, 30));
      else if (fail) throw new Error('i2c error');
      pin = on;
    },
  };
  await acts.load([{ actuator: make('a', 'pump_grow', gpio(5)), driver: slow }]);
  const run = acts.run('a', 20, 'manual');
  await new Promise((r) => setTimeout(r, 5));
  fail = true;
  await acts.load([]);
  assert.equal(await run.done, false);
  assert.equal(pin, true);
  assert.deepEqual(acts.active(), ['a']);
  assert.equal(acts.stuckPump(), 'a');
  fail = false;
  await acts.watchdog();
  assert.equal(pin, false);
  assert.deepEqual(acts.active(), []);
});

test('a stuck bridge whose retry fails half-way still leaves the output that uses one of its pins off (review of #211)', async () => {
  const bridge: ActuatorBinding = { driver: 'l298n', i2cBus: 1, i2cAddress: 32, in1: 5, in2: 6, enable: null };
  const relay: ActuatorBinding = { driver: 'mcp23017', i2cBus: 1, i2cAddress: 32, pin: 6, activeLow: true };
  const high = new Map<number, boolean>();
  let broken = false;
  const acts = new Actuators(() => {});
  const old = {
    set: async (on: boolean) => {
      high.set(6, false);
      if (broken) throw new Error('i2c error');
      high.set(5, on);
    },
  };
  await acts.load([{ actuator: make('a', 'pump_grow', bridge), driver: old }]);
  broken = true;
  await acts.run('a', 20, 'manual').done;
  await acts.load([{ actuator: make('fan', 'fan', relay), driver: { set: async (on) => void high.set(6, !on) } }]);
  await acts.watchdog();
  assert.deepEqual(acts.active(), ['a']);
  assert.equal(high.get(6), true, 'active-low: high is off');
});
