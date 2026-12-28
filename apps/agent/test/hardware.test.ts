import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Actuator } from '@grover/contracts';
import { Actuators } from '../src/actuators.ts';
import { HardwareDrivers, Mcp23017, l298n } from '../src/drivers/hardware.ts';
import { MockDrivers } from '../src/drivers/mock.ts';

/** A fake I²C bus that records register writes per chip. */
function bus() {
  const regs = new Map<number, number>([
    [0x00, 0xff], // IODIRA: inputs at power-on
    [0x01, 0xff], // IODIRB
    [0x14, 0x00],
    [0x15, 0x00],
  ]);
  const log: [number, number][] = [];
  return {
    regs,
    log,
    async writeByte(_addr: number, reg: number, value: number) {
      regs.set(reg, value);
      log.push([reg, value]);
    },
    async close() {},
  };
}

/** Is `pin` driven, and at which level? null while it is still an input. */
const driven = (b: ReturnType<typeof bus>, pin: number) => {
  const iodir = b.regs.get(pin < 8 ? 0x00 : 0x01)!;
  if (iodir & (1 << (pin % 8))) return null;
  return (b.regs.get(pin < 8 ? 0x14 : 0x15)! >> (pin % 8)) & 1;
};

test('MCP23017: an active-low relay is never driven low (on) at start-up or shutdown', async () => {
  const b = bus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  assert.equal(driven(b, 3), null, 'init drives no pin: they stay inputs until claimed');
  await chip.claim(3, true); // active-low relay on pin 3
  assert.equal(driven(b, 3), 1, 'claimed off: high');
  await chip.claim(9, false); // active-high relay on pin 9 (port B)
  assert.equal(driven(b, 9), 0);
  await chip.write(3, true, true); // on
  assert.equal(driven(b, 3), 0);
  await chip.close();
  assert.equal(driven(b, 3), 1, 'shutdown leaves the active-low relay off (high)');
  assert.equal(driven(b, 9), 0);
  // The output latch is always written before the pin becomes an output.
  const firstIodirA = b.log.findIndex(([reg, v]) => reg === 0x00 && v !== 0xff);
  const olatBefore = b.log.slice(0, firstIodirA).some(([reg, v]) => reg === 0x14 && (v & 0b1000) !== 0);
  assert.ok(olatBefore, 'latch set high before the direction changes');
});

// F-018: a pump through an L298N bridge, its inputs on MCP23017 pins. Forward only: IN2 is never driven high.
test('L298N on an MCP23017: forward on, both inputs low when off, at start-up and at shutdown; IN2 never high', async () => {
  const b = bus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  const driver = await l298n(chip, { in1: 4, in2: 5, enable: 6 });
  assert.deepEqual([driven(b, 4), driven(b, 5), driven(b, 6)], [0, 0, 0], 'claimed off: all low');
  await driver.set(true);
  assert.deepEqual([driven(b, 4), driven(b, 5), driven(b, 6)], [1, 0, 1], 'forward: IN1 high, IN2 low, enabled');
  await driver.set(false);
  assert.deepEqual([driven(b, 4), driven(b, 5), driven(b, 6)], [0, 0, 0], 'off: all low');
  await driver.set(true);
  await chip.close();
  assert.deepEqual([driven(b, 4), driven(b, 5), driven(b, 6)], [0, 0, 0], 'shutdown: all low');
  const in2High = b.log.some(([reg, v]) => reg === 0x14 && (v & (1 << 5)) !== 0);
  assert.equal(in2High, false, 'IN2 was never written high');
  // On: IN2 is set low before IN1 goes high; off: the enable drops before IN1.
  // Its own chip: a closed one refuses writes since the review of #195.
  const b2 = bus();
  const open = new Mcp23017(b2 as never, 0x20);
  await open.init();
  const noEnable = await l298n(open, { in1: 0, in2: 1, enable: null });
  await noEnable.set(true);
  assert.deepEqual([driven(b2, 0), driven(b2, 1)], [1, 0], 'enable jumpered on the board: IN1 alone');
});

test('L298N through the safety layer: Stop all leaves both inputs low while the pump was running', async () => {
  const b = bus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  const acts = new Actuators(() => {});
  const pump: Actuator = {
    id: 'grow',
    roomId: 'r',
    potId: null,
    kind: 'pump_grow',
    name: 'Grow',
    enabled: true,
    binding: { driver: 'l298n', i2cBus: 1, i2cAddress: 0x20, in1: 4, in2: 5, enable: null },
    maxRunMs: 10_000,
    mlPerSecond: null,
  };
  await acts.load([{ actuator: pump, driver: await l298n(chip, { in1: 4, in2: 5, enable: null }) }]);
  const { done } = acts.run('grow', 5_000, 'manual');
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual([driven(b, 4), driven(b, 5)], [1, 0], 'running forward');
  await acts.allOff('manual');
  await done.catch(() => {});
  assert.deepEqual([driven(b, 4), driven(b, 5)], [0, 0], 'stopped: both low');
});

// Review of #29: failed writes and shared pins.
/** A bus whose next writes to `reg` fail while `fail` says so. */
function flakyBus() {
  const b = bus();
  let fail: ((reg: number, value: number) => boolean) | null = null;
  return {
    ...b,
    failWhen(f: typeof fail) {
      fail = f;
    },
    async writeByte(addr: number, reg: number, value: number) {
      if (fail?.(reg, value)) throw new Error('i2c write failed');
      return b.writeByte(addr, reg, value);
    },
  };
}

test('L298N: a failed write while switching on leaves the bridge off, and no later write turns it on', async () => {
  const b = flakyBus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  const driver = await l298n(chip, { in1: 4, in2: 5, enable: 6 });
  await chip.claim(0, false); // a relay on the same bank
  b.failWhen((reg, v) => reg === 0x14 && (v & (1 << 6)) !== 0); // the EN write fails
  await assert.rejects(driver.set(true));
  b.failWhen(null);
  assert.deepEqual([driven(b as never, 4), driven(b as never, 6)], [0, 0], 'IN1 and EN low after the failure');
  await chip.write(0, true, false); // the relay switches: the bank is written again
  assert.deepEqual(
    [driven(b as never, 4), driven(b as never, 6)],
    [0, 0],
    'a later write does not push a stale IN1/EN high',
  );
});

test('L298N: switching off tries every pin even when one write fails', async () => {
  const b = flakyBus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  const driver = await l298n(chip, { in1: 8, in2: 9, enable: 10 }); // port B: one register per write
  await driver.set(true);
  let failed = false;
  b.failWhen((reg, v) => !failed && reg === 0x15 && (v & (1 << 2)) === 0 && (failed = true)); // EN off fails once
  await assert.rejects(driver.set(false));
  b.failWhen(null);
  assert.equal(driven(b as never, 8), 0, 'IN1 low although EN failed');
  await chip.write(11, false, false);
  assert.equal(driven(b as never, 10), 0, 'the next write of the bank drives EN low too');
});

test('L298N: EN is claimed low first, IN2 goes low before IN1 rises, EN drops before IN1', async () => {
  const b = bus();
  const chip = new Mcp23017(b as never, 0x20);
  await chip.init();
  const driver = await l298n(chip, { in1: 4, in2: 5, enable: 6 });
  const dirWrites = b.log.filter(([reg]) => reg === 0x00).map(([, v]) => v);
  assert.equal(dirWrites[1]! & (1 << 6), 0, 'EN becomes an output first');
  b.log.length = 0;
  await driver.set(true);
  const on = b.log.filter(([reg]) => reg === 0x14).map(([, v]) => v);
  assert.ok(
    on.findIndex((v) => v & (1 << 4)) > on.findIndex((v) => !(v & (1 << 5))),
    'IN2 low written before IN1 high',
  );
  b.log.length = 0;
  await driver.set(false);
  const off = b.log.filter(([reg]) => reg === 0x14).map(([, v]) => v);
  assert.equal(off[0]! & (1 << 6), 0, 'EN dropped first');
  assert.notEqual(off[0]! & (1 << 4), 0, 'IN1 still high at that moment');
});

test('MCP23017: two outputs of one bank written at once both take effect (B-043, review of #211)', async () => {
  const b = bus();
  const slow = {
    ...b,
    writeByte: async (addr: number, reg: number, value: number) => {
      await new Promise((r) => setTimeout(r, 2));
      return b.writeByte(addr, reg, value);
    },
  };
  const chip = new Mcp23017(slow as never, 0x20);
  await chip.init();
  await chip.claim(0, false); // a pump
  await chip.claim(1, false); // a fan
  await chip.write(0, true, false);
  await Promise.all([chip.write(0, false, false), chip.write(1, true, false)]);
  assert.equal(driven(b, 0), 0, 'the pump stays off');
  assert.equal(driven(b, 1), 1);
  await Promise.all([chip.write(0, false, false), chip.write(1, false, false)]);
  assert.equal(driven(b, 0), 0);
  assert.equal(driven(b, 1), 0);
});

test('MCP23017: a pump whose switch-on stalls while the chip is closed does not go on afterwards (review of #195)', async () => {
  const b = bus();
  let stalled = false;
  let answer = () => {};
  const stalling = {
    ...b,
    writeByte: async (addr: number, reg: number, value: number) => {
      if (stalled) {
        stalled = false;
        await new Promise<void>((r) => (answer = r));
      }
      return b.writeByte(addr, reg, value);
    },
  };
  const chip = new Mcp23017(stalling as never, 0x20);
  await chip.init();
  const pump = await l298n(chip, { in1: 0, in2: 1, enable: 2 });
  stalled = true;
  const on = pump.set(true).catch(() => {});
  await new Promise((r) => setImmediate(r));
  const closing = chip.close();
  answer();
  await Promise.all([on, closing]);
  assert.deepEqual(
    [0, 1, 2].map((pin) => driven(b, pin)),
    [0, 0, 0],
  );
});

test('MCP23017: one write that never answers does not hold the chip; nothing on it counts as off meanwhile (B-050)', async () => {
  const b = bus();
  let stall = false;
  let answer = () => {};
  const stalling = {
    ...b,
    writeByte: async (addr: number, reg: number, value: number) => {
      if (stall) {
        stall = false;
        await new Promise<void>((r) => (answer = r));
      }
      return b.writeByte(addr, reg, value);
    },
  };
  const chip = new Mcp23017(stalling as never, 0x20);
  await chip.init();
  await chip.claim(0, false); // a pump
  await chip.claim(1, false); // a fan
  await chip.write(1, true, false);
  stall = true;
  await assert.rejects(chip.write(0, true, false), /did not answer/);
  await assert.rejects(chip.write(1, false, false), /did not answer/, 'the old write may still land');
  assert.equal(driven(b, 1), 0, 'but the fan was switched off');
  const writes = b.log.length;
  await assert.rejects(chip.write(1, true, false), /did not answer/);
  assert.equal(b.log.length, writes, 'and nothing is switched on');
  answer(); // the old write lands: pump and fan on
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual([driven(b, 0), driven(b, 1)], [0, 0], 'the chip is put right at once');
  await chip.write(1, true, false);
  assert.deepEqual([driven(b, 0), driven(b, 1)], [0, 1]);
  await chip.close();
});

/** A bus whose next write to `stall.reg` lands only after `stall.answer()`; other writes overtake it. */
function stallingBus() {
  const b = bus();
  const stall = { reg: -1, answer: () => {} };
  const writeByte = async (addr: number, reg: number, value: number) => {
    if (reg === stall.reg) {
      stall.reg = -1;
      await new Promise<void>((r) => (stall.answer = r));
    }
    return b.writeByte(addr, reg, value);
  };
  return { b, stall, bus: { ...b, writeByte } };
}

test('a chip whose start is slow once stays one chip: stopping switches off what was opened meanwhile (review of B-050)', async () => {
  const { b, stall, bus: slow } = stallingBus();
  const drivers = new HardwareDrivers(new MockDrivers());
  drivers['i2c'] = { openPromisified: async () => slow } as never;
  const open = (pin: number) =>
    drivers.actuator({
      id: `p${pin}`,
      binding: { driver: 'mcp23017', i2cBus: 1, i2cAddress: 0x20, pin, activeLow: true },
    } as Actuator);
  stall.reg = 0x01;
  const light = open(8).catch((err: Error) => err.message);
  const pump = await open(1);
  await open(2);
  assert.deepEqual([driven(b, 1), driven(b, 2)], [1, 1], 'pump and fan are off');
  stall.answer();
  assert.match(String(await light), /did not answer/);
  await new Promise((r) => setTimeout(r, 20));
  await pump.set(true);
  assert.equal(driven(b, 1), 0);
  await drivers.close();
  assert.deepEqual([driven(b, 1), driven(b, 2)], [1, 1], 'both are off after the stop');
});

test('MCP23017: a pin set up while an older set-up write is unanswered still works once that one lands (review of B-050)', async () => {
  const { b, stall, bus: slow } = stallingBus();
  const chip = new Mcp23017(slow as never, 0x20);
  await chip.init();
  stall.reg = 0x00;
  const first = chip.claim(0, false).catch((err: Error) => err.message);
  await new Promise((r) => setImmediate(r)); // on its way, before pin 1 is known
  await chip.claim(1, false);
  stall.answer(); // makes pin 1 an input again
  assert.match(String(await first), /did not answer/);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(driven(b, 1), 0, 'driven, and off');
  await chip.write(1, true, false);
  assert.equal(driven(b, 1), 1);
  await chip.close();
});
