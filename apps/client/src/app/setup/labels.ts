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

export const ACTUATOR_LABELS: Record<ActuatorKindId, string> = {
  light: 'Light',
  fan: 'Fan',
  water_loop: 'Pot recirculation',
  pump_water: 'Water pump (into the mixing tank)',
  pump_ph_down: 'pH-down pump',
  pump_grow: 'Grow nutrient pump',
  pump_micro: 'Micro nutrient pump',
  pump_bloom: 'Bloom nutrient pump',
  pump_ripen: 'Ripen nutrient pump',
  pump_transfer: 'Pot feed pump (from the mixing tank)',
};

export const actuatorKinds = ACTUATOR_KIND_IDS.map((id) => ({ id, label: ACTUATOR_LABELS[id], pump: isPump(id) }));
export const probeKinds = PROBE_KIND_IDS.map((id: ProbeKindId) => ({
  id,
  label: `probeKind.${id}` as const,
  unit: PROBE_KINDS[id].unit,
}));

export const PROBE_DRIVERS = [
  { id: 'mock', label: 'pdriver.mock' },
  { id: 'ds18b20', label: 'pdriver.ds18b20' },
  { id: 'ads1115', label: 'pdriver.ads1115' },
  { id: 'hcsr04', label: 'pdriver.hcsr04' },
] as const satisfies readonly { id: string; label: MessageKey }[];

export const ACTUATOR_DRIVERS = [
  { id: 'mock', label: 'Simulated' },
  { id: 'gpio', label: 'GPIO pin' },
  { id: 'mcp23017', label: 'MCP23017 expander pin' },
  { id: 'l298n', label: 'L298N motor driver (pumps)' },
] as const;

export const tankRoles = TANK_ROLES.map((id) => ({ id, label: TANK_TITLES[id].replace(' tank', '') }));
