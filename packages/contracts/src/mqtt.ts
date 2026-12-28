import { z } from 'zod';
import {
  Actuation,
  Actuator,
  ActuationSource,
  Id,
  OperatingMode,
  Probe,
  Reading,
  Schedule,
  actuatorPins,
} from './domain.ts';
import { FeedPlan } from './feeding.ts';

/**
 * MQTT protocol between hub (broker) and agents.
 *
 *   grover/agents/{agentId}/status    agent → hub  retained; last will = offline
 *   grover/agents/{agentId}/events    agent → hub  readings and actuations, QoS 1
 *   grover/agents/{agentId}/config    hub → agent  retained; everything the agent needs to run alone
 *   grover/agents/{agentId}/commands  hub → agent  QoS 0: never kept for an agent that is gone; stop_all QoS 1 (B-039)
 *   grover/agents/{agentId}/acks      agent → hub  one per command
 *
 * Version 2 adds feeds (the `feed` command and event). Version 3 adds the `dark` schedule rule (F-007): an agent on
 * an older version refuses the config (a fault) and keeps running its previous one; update hub and agent together.
 *
 * Agents connect with username = agentId and password = agent token.
 */
/**
 * 5: schedules may name their weekdays (F-016); an older agent would run them every day.
 * 6: the `l298n` actuator binding (F-018).
 * 7: the config carries the open timed switches (F-032): the agent holds a timed switch across its schedule edges,
 *    and the hub refuses a timed switch for an agent older than this.
 */
export const PROTOCOL_VERSION = 7;
/** The first protocol whose agents hold a timed switch across their schedules (F-032). */
export const TIMER_PROTOCOL = 7;
/** The first protocol whose agents apply probe calibrations (v4); an older agent reports volts. */
export const CALIBRATION_PROTOCOL = 4;

export const topics = {
  status: (agentId: string) => `grover/agents/${agentId}/status`,
  events: (agentId: string) => `grover/agents/${agentId}/events`,
  config: (agentId: string) => `grover/agents/${agentId}/config`,
  commands: (agentId: string) => `grover/agents/${agentId}/commands`,
  acks: (agentId: string) => `grover/agents/${agentId}/acks`,
} as const;

const TOPIC_RE = /^grover\/agents\/([a-z0-9][a-z0-9_-]*)\/(status|events|config|commands|acks)$/;
export type TopicKind = keyof typeof topics;

export function parseTopic(topic: string): { agentId: string; kind: TopicKind } | null {
  const m = TOPIC_RE.exec(topic);
  return m ? { agentId: m[1]!, kind: m[2] as TopicKind } : null;
}

export const AgentStatus = z.object({
  state: z.enum(['online', 'offline']),
  protocol: z.number().int(),
  version: z.string(),
  /** Hash of the config the agent is running, so the hub can tell it is current. */
  configHash: z.string().nullable(),
  mode: OperatingMode.nullable(),
  /** Actuators currently on. */
  active: z.array(Id),
  /** Actuators whose switch-off failed: they may still be on, and the agent keeps trying (B-047). An older agent sends none. */
  stuck: z.array(Id).optional(),
  /** The feed the agent is running, if any: lets the hub close a feed it lost track of. */
  feed: z.string().nullable().default(null),
  /** Events still in the agent's outbox: until it is 0, a feed report may be on its way. */
  queued: z.number().int().min(0).default(0),
  at: z.number().int(),
});
export type AgentStatus = z.infer<typeof AgentStatus>;

/** Agent events carry a per-agent sequence number for ordering; the hub stores each event once (keyed by subject and time). */
export const AgentEvent = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('reading'),
    seq: z.number().int(),
    reading: Reading,
    /** `calibratedAt` of the calibration the agent applied (null: none); the hub keeps only current ones. */
    calibratedAt: z.number().int().nullable().default(null),
  }),
  z.object({ type: z.literal('actuation'), seq: z.number().int(), actuation: Actuation }),
  z.object({
    type: z.literal('fault'),
    seq: z.number().int(),
    at: z.number().int(),
    subject: z.string(),
    message: z.string(),
  }),
  /** Progress of a feed: started, one line per step, then done or aborted (with the reason). */
  z.object({
    type: z.literal('feed'),
    seq: z.number().int(),
    at: z.number().int(),
    feedId: z.string(),
    potId: Id,
    state: z.enum(['started', 'step', 'done', 'aborted']),
    message: z.string(),
  }),
]);
export type AgentEvent = z.infer<typeof AgentEvent>;

/** Everything an agent needs to keep running without the hub. */
export const AgentConfig = z
  .object({
    protocol: z.literal(PROTOCOL_VERSION),
    agentId: Id,
    roomId: Id,
    mode: OperatingMode,
    probes: z.array(Probe),
    actuators: z.array(Actuator),
    schedules: z.array(Schedule),
    /**
     * Open timed switches (F-032): until `until`, the agent holds the actuator `on` or off (also after a restart) and
     * none of its schedules switches it, except a dark rule, which still keeps a light off. Past `until` with the
     * timer still here (the hub is away), the actuator catches up to its schedules. The hub sends the revert.
     */
    timers: z.array(z.object({ actuatorId: Id, on: z.boolean(), until: z.number().int() })).default([]),
    /**
     * The agent has no tent (B-043): it switches everything off, forgets this and any saved config, and confirms with
     * this config's hash in its status. Only `noTentConfig` sets it. No protocol bump: an agent from before it drops
     * the field and runs a config that is off and empty, which is as safe.
     */
    noTent: z.literal(true).optional(),
    /** IANA zone for schedule times. */
    timezone: z.string(),
    issuedAt: z.number().int(),
  })
  .superRefine((c, ctx) => {
    // No two actuators drive the same pin (a relay on a bridge's IN2 would run its pump backwards).
    const seen = new Map<string, string>();
    for (const a of c.actuators) {
      const pins = actuatorPins(a.binding);
      for (const pin of pins) {
        const other = seen.get(pin);
        if (other)
          ctx.addIssue({
            code: 'custom',
            message: `${a.id} and ${other} use the same pin (${pin})`,
            path: ['actuators'],
          });
        seen.set(pin, a.id);
      }
    }
  });
export type AgentConfig = z.infer<typeof AgentConfig>;

/**
 * The CONNACK code of the hub's clear refusal: this agent was deleted, or its key replaced (B-043). Refused for 10
 * minutes, an agent switches everything off, so the code ("identifier rejected") is one that nothing else gives our
 * agents: a hub from before it answers 4 to everyone, other brokers answer 4 or 5 to a bad login, and 4 from this hub
 * only says "I do not know you", as a hub that lost its list does.
 */
export const REFUSED_CODE = 2;

/** What the hub sends an agent that has no tent (B-043). `roomId` is a filler an older agent's schema asks for. */
export function noTentConfig(agentId: string): AgentConfig {
  return AgentConfig.parse({
    protocol: PROTOCOL_VERSION,
    agentId,
    roomId: 'none',
    mode: 'off',
    probes: [],
    actuators: [],
    schedules: [],
    noTent: true,
    timezone: 'UTC',
    issuedAt: Date.now(),
  });
}

/** Whether a status says the agent has no tent and everything is off, in the words of a current or an older agent. */
export function confirmsNoTent(agentId: string, status: Pick<AgentStatus, 'configHash' | 'active'>): boolean {
  const config = noTentConfig(agentId);
  const { noTent: _unknownToOlder, ...older } = config;
  return status.active.length === 0 && [configHash(config), configHash(older)].includes(status.configHash ?? '');
}

/**
 * The agent's own cached `config.json` at start (B-006): a config of the previous protocol is still run, with the
 * fields that protocol added at their defaults, so an upgraded agent keeps its schedules until the hub sends a new one.
 * Every bump so far only added fields with defaults; a bump that changes what an older field means must upgrade it
 * here. A newer or unknown protocol is refused, as over MQTT.
 */
export function parseCachedConfig(data: unknown): ReturnType<typeof AgentConfig.safeParse> {
  const previous =
    typeof data === 'object' && data !== null && (data as { protocol?: unknown }).protocol === PROTOCOL_VERSION - 1;
  return AgentConfig.safeParse(previous ? { ...data, protocol: PROTOCOL_VERSION } : data);
}

export const AgentCommand = z.discriminatedUnion('kind', [
  /** `raw`: the driver's value before calibration, for taking calibration points; not stored as a reading. */
  z.object({ id: z.string(), kind: z.literal('read'), probeId: Id, raw: z.boolean().default(false) }),
  /** Bounded run. The agent clamps durationMs to the actuator's maxRunMs. */
  z.object({
    id: z.string(),
    kind: z.literal('run'),
    actuatorId: Id,
    durationMs: z.number().int().positive(),
    source: ActuationSource,
  }),
  z.object({ id: z.string(), kind: z.literal('switch'), actuatorId: Id, on: z.boolean(), source: ActuationSource }),
  z.object({ id: z.string(), kind: z.literal('stop_all'), source: ActuationSource }),
  /** Runs a whole feed. Acked when it starts (or is refused); progress follows as `feed` events. */
  z.object({ id: z.string(), kind: z.literal('feed'), plan: FeedPlan }),
]);
export type AgentCommand = z.infer<typeof AgentCommand>;

export const CommandAck = z.object({
  id: z.string(),
  ok: z.boolean(),
  error: z.string().nullable(),
  /** For a read: the value (and `at` is the reading's time). For a run: the clamped duration. */
  value: z.number().nullable(),
  at: z.number().int(),
  /** For a read: `calibratedAt` of the calibration applied (null: none, or a raw read). */
  calibratedAt: z.number().int().nullable().default(null),
  /** For a switch-off or Stop all that failed: the actuators it left on; the agent keeps trying (B-047). */
  stuck: z.array(Id).optional(),
});
export type CommandAck = z.infer<typeof CommandAck>;

/** Stable, dependency-free hash of a config (issuedAt excluded) so hub and agent can compare versions. FNV-1a, 64-bit. */
export function configHash(config: AgentConfig): string {
  const { issuedAt: _issuedAt, ...rest } = config;
  const text = JSON.stringify(rest);
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}
