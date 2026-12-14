import { Actuator, Pot, Probe, Room, Schedule } from '@grover/contracts';
import { DEFAULT_TANK_COLOURS } from '@grover/contracts/kinds';
import {
  actuatorDraft,
  actuatorWiring,
  describeDays,
  describeRule,
  parseI2cAddress,
  potDraft,
  probeDraft,
  probeWiring,
  roomDraft,
  scheduleDraft,
  slugify,
  toActuator,
  toPot,
  toProbe,
  toRoom,
  toSchedule,
  uniqueId,
} from './drafts';
import { type Translate, translate } from '../i18n';

const en: Translate = (key, params) => translate('en', key, params);
const it_: Translate = (key, params) => translate('it', key, params);

describe('setup drafts', () => {
  it('makes ids from names and keeps them unique', () => {
    expect(slugify('Grow pump #2')).toBe('grow-pump-2');
    expect(slugify('  Pièce à vivre  ')).toBe('piece-a-vivre');
    expect(uniqueId('pot', ['pot', 'pot-2'])).toBe('pot-3');
    expect(uniqueId('', [])).toBe('item');
  });

  it('reads I²C addresses in hex or decimal', () => {
    expect(parseI2cAddress('0x20')).toBe(32);
    expect(parseI2cAddress('72')).toBe(72);
    expect(parseI2cAddress('0xzz')).toBeNaN();
  });

  it('round-trips every probe binding through a draft', () => {
    const probes: Probe[] = [
      {
        id: 'a',
        roomId: 'r',
        potId: null,
        kind: 'water_temperature',
        name: 'A',
        enabled: true,
        binding: { driver: 'ds18b20', address: '28-01' },
        tank: null,
        alertBelow: null,
        alertAbove: 30,
        calibration: null,
      },
      {
        id: 'b',
        roomId: 'r',
        potId: 'p1',
        kind: 'ph',
        name: 'B',
        enabled: false,
        binding: { driver: 'ads1115', i2cBus: 1, i2cAddress: 0x48, channel: 2 },
        tank: null,
        alertBelow: null,
        alertAbove: null,
        calibration: null,
      },
      {
        id: 'c',
        roomId: 'r',
        potId: null,
        kind: 'water_level',
        name: 'Grow tank',
        enabled: true,
        binding: { driver: 'mock' },
        tank: 'grow',
        alertBelow: 3,
        alertAbove: null,
        calibration: null,
      },
    ];
    for (const p of probes) expect(Probe.parse(toProbe(probeDraft(p), 'r'))).toEqual(p);
    expect(probeWiring(probes[1]!.binding, en)).toBe('ADS1115 0x48 ch 2');
    expect(probeWiring(probes[1]!.binding, it_)).toBe('ADS1115 0x48 can. 2');
  });

  it('keeps tanks off pots and reads optional alert numbers', () => {
    const d = {
      ...probeDraft(),
      id: 'x',
      name: 'Water tank',
      kind: 'water_level' as const,
      potId: 'pot-1',
      tank: 'water' as const,
      alertBelow: ' 5 ',
      alertAbove: '',
    };
    const p = toProbe(d, 'r');
    expect(p.potId).toBeNull();
    expect(p.alertBelow).toBe(5);
    expect(p.alertAbove).toBeNull();
    expect(toProbe({ ...d, kind: 'ph' }, 'r').tank).toBeNull();
    expect(Probe.safeParse(toProbe({ ...d, alertBelow: 'lots' }, 'r')).success).toBe(false);
  });

  it('round-trips pots; 0 litres per cm means unknown', () => {
    const pot: Pot = { id: 'p', roomId: 'r', name: 'Pot', liters: 15, feedLiters: 2, litersPerCm: 0.5 };
    expect(Pot.parse(toPot(potDraft(pot), 'r'))).toEqual(pot);
    expect(toPot({ ...potDraft(pot), litersPerCm: 0 }, 'r').litersPerCm).toBeNull();
  });

  it('round-trips pumps and switches, dropping pump-only values on switches', () => {
    const pump: Actuator = {
      id: 'g',
      roomId: 'r',
      potId: null,
      kind: 'pump_grow',
      name: 'Grow',
      enabled: true,
      binding: { driver: 'mcp23017', i2cBus: 1, i2cAddress: 0x20, pin: 3, activeLow: false },
      maxRunMs: 30_000,
      mlPerSecond: 1.5,
    };
    expect(Actuator.parse(toActuator(actuatorDraft(pump), 'r', true))).toEqual(pump);
    expect(actuatorWiring(pump.binding, en)).toBe('MCP23017 0x20 pin 3');

    const light = toActuator(
      { ...actuatorDraft(), kind: 'light', name: 'Light', id: 'l', driver: 'gpio', pin: 17, mlPerSecond: 2 },
      'r',
      false,
    );
    expect(light.maxRunMs).toBe(0);
    expect(light.mlPerSecond).toBeNull();
    expect(light.binding).toEqual({ driver: 'gpio', pin: 17, activeLow: false });

    const uncalibrated = toActuator({ ...actuatorDraft(pump), mlPerSecond: 0 }, 'r', true);
    expect(uncalibrated.mlPerSecond).toBeNull();
  });

  it('an L298N pump (F-018): IN1, IN2 and an optional EN, described in the list', () => {
    const pump: Actuator = {
      id: 'grow',
      roomId: 'r',
      potId: null,
      kind: 'pump_grow',
      name: 'Grow',
      enabled: true,
      binding: { driver: 'l298n', i2cBus: 1, i2cAddress: 0x21, in1: 4, in2: 5, enable: 6 },
      maxRunMs: 30_000,
      mlPerSecond: 1.5,
    };
    expect(Actuator.parse(toActuator(actuatorDraft(pump), 'r', true))).toEqual(pump);
    const jumpered = toActuator({ ...actuatorDraft(pump), enable: '' }, 'r', true);
    expect(jumpered.binding).toEqual({ driver: 'l298n', i2cBus: 1, i2cAddress: 0x21, in1: 4, in2: 5, enable: null });
    expect(actuatorWiring(pump.binding, en)).toBe('L298N on MCP23017 0x21: IN1 4, IN2 5, EN 6');
    expect(actuatorWiring(jumpered.binding, en)).toBe('L298N on MCP23017 0x21: IN1 4, IN2 5');
    expect(actuatorWiring(pump.binding, it_)).toBe('L298N su MCP23017 0x21: IN1 4, IN2 5, EN 6');
    expect(actuatorWiring({ driver: 'gpio', pin: 17, activeLow: true }, it_)).toBe('GPIO 17 (attivo basso)');
    expect(actuatorWiring({ driver: 'mock' }, it_)).toBe('Simulato');
  });

  it('round-trips schedules and reads a list of times', () => {
    const schedules: Schedule[] = [
      {
        id: 'w',
        target: { type: 'actuator', actuatorId: 'light' },
        rule: { kind: 'window', from: '06:00', to: '00:00' },
        enabled: true,
        days: [1, 2, 3, 4, 5],
      },
      {
        id: 'a',
        target: { type: 'actuator', actuatorId: 'pump' },
        rule: { kind: 'at', times: ['08:00', '20:00'], durationMs: 2000 },
        enabled: true,
        days: null,
      },
      {
        id: 'e',
        target: { type: 'probe', probeId: 'ph' },
        rule: { kind: 'every', everyMinutes: 5, durationMs: 0 },
        enabled: false,
        days: [6, 7],
      },
    ];
    for (const s of schedules) expect(Schedule.parse(toSchedule(scheduleDraft(s)))).toEqual(s);
    const dark: Schedule = {
      id: 'd',
      target: { type: 'actuator', actuatorId: 'light' },
      rule: { kind: 'dark' },
      enabled: true,
      days: null,
    };
    expect(Schedule.parse(toSchedule(scheduleDraft(dark)))).toEqual(dark);
    expect(toSchedule({ ...scheduleDraft(schedules[1]), times: '07:00,19:30  21:00' }).rule).toEqual({
      kind: 'at',
      times: ['07:00', '19:30', '21:00'],
      durationMs: 2000,
    });
    expect(describeRule(schedules[1]!.rule, en)).toBe('at 08:00, 20:00 for 2 s');
    expect(describeRule(schedules[1]!.rule, it_)).toBe('alle 08:00, 20:00 per 2 s');
    expect(describeRule({ kind: 'window', from: '06:00', to: '00:00' }, it_)).toBe('acceso 06:00–00:00');
    expect(describeRule({ kind: 'every', everyMinutes: 5, durationMs: 0 }, it_)).toBe('ogni 5 min');
    expect(describeRule({ kind: 'dark' }, en)).toBe('off all day');
  });

  it('weekdays (F-016): all seven ticked is every day; none is refused; the list words weekdays and weekend apart', () => {
    const d = scheduleDraft();
    expect(d.days).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(toSchedule({ ...d, id: 'x', targetId: 'light', days: [1, 2, 3, 4, 5, 6, 7] }).days).toBeNull();
    expect(toSchedule({ ...d, id: 'x', targetId: 'light', days: [7, 6] }).days).toEqual([6, 7]);
    expect(Schedule.safeParse(toSchedule({ ...d, id: 'x', targetId: 'light', days: [] })).success).toBe(false);
    expect(describeDays(null, en)).toBe('every day');
    expect(describeDays([1, 2, 3, 4, 5], en)).toBe('Mon–Fri');
    expect(describeDays([6, 7], en)).toBe('Sat, Sun');
    expect(describeDays([1, 3, 6], en)).toBe('Mon, Wed · Sat');
    expect(describeDays(null, it_)).toBe('ogni giorno');
    expect(describeDays([1, 2, 3, 4, 5], it_)).toBe('Lun–Ven');
    expect(describeDays([1, 3, 6], it_)).toBe('Lun, Mer · Sab');
  });

  it('round-trips rooms; no calendar means no start date', () => {
    const room: Room = {
      id: 'r',
      name: 'Room',
      agentId: 'pi-1',
      mode: 'silent',
      autoFeed: true,
      mixEmptyLevel: 1.5,
      mixSettleSeconds: 30,
      feedCooldownMinutes: 90,
      waterEc: 0.25,
      waterPh: 7.2,
      lightFrom: 'calendar',
      lightStart: '07:00',
      lightPlantId: 'p1',
      calendarId: 'default',
      calendarStart: '2026-11-01',
      tankColours: { grow: '#1a7f37' },
    };
    expect(Room.parse(toRoom(roomDraft(room)))).toEqual(room);
    // Every tank has a colour in the form; only the ones that differ from the default are stored (F-017).
    expect(roomDraft(room).tankColours.bloom).toBe(DEFAULT_TANK_COLOURS.bloom);
    expect(
      toRoom({ ...roomDraft(room), tankColours: { ...roomDraft(room).tankColours, grow: DEFAULT_TANK_COLOURS.grow } })
        .tankColours,
    ).toEqual({});
    const bare = toRoom({ ...roomDraft(room), agentId: '', calendarId: '' });
    expect(bare.agentId).toBeNull();
    expect(bare.calendarStart).toBeNull();
  });
});
