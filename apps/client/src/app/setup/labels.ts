import type { ActuatorKindId, ProbeKindId } from '@grover/contracts/kinds';
import type { MessageKey } from '../i18n';
import {
  ACTUATOR_KIND_IDS,
  PROBE_KIND_IDS,
  PROBE_KINDS,
  TANK_ROLES,
  TANK_TITLES,
  isPump,
} from '@grover/contracts/kinds';

/** The message key of each actuator kind's name. */
export const ACTUATOR_LABELS: Record<ActuatorKindId, MessageKey> = {
  light: 'actuator.light',
  fan: 'actuator.fan',
  water_loop: 'actuator.water_loop',
  pump_water: 'actuator.pump_water',
  pump_ph_down: 'actuator.pump_ph_down',
  pump_grow: 'actuator.pump_grow',
  pump_micro: 'actuator.pump_micro',
  pump_bloom: 'actuator.pump_bloom',
  pump_ripen: 'actuator.pump_ripen',
  pump_transfer: 'actuator.pump_transfer',
};

export const actuatorKinds = ACTUATOR_KIND_IDS.map((id) => ({ id, label: ACTUATOR_LABELS[id], pump: isPump(id) }));
export const probeKinds = PROBE_KIND_IDS.map((id: ProbeKindId) => ({
  id,
  label: PROBE_KINDS[id].title,
  unit: PROBE_KINDS[id].unit,
}));

export const PROBE_DRIVERS = [
  { id: 'mock', label: 'Simulated' },
  { id: 'ds18b20', label: 'DS18B20 (1-Wire temperature)' },
  { id: 'ads1115', label: 'ADS1115 (analog over I²C)' },
  { id: 'hcsr04', label: 'HC-SR04 (not supported on the Pi)' },
] as const;

export const ACTUATOR_DRIVERS = [
  { id: 'mock', label: 'driver.mock' },
  { id: 'gpio', label: 'driver.gpio' },
  { id: 'mcp23017', label: 'driver.mcp23017' },
  { id: 'l298n', label: 'driver.l298n' },
] as const satisfies readonly { id: string; label: MessageKey }[];

export const tankRoles = TANK_ROLES.map((id) => ({ id, label: TANK_TITLES[id].replace(' tank', '') }));
