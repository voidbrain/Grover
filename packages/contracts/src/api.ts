import { z } from 'zod';
import { Actuation, OperatingMode, Reading, type ProbeKind } from './domain.ts';
import { AgentStatus } from './mqtt.ts';
import type { HubText } from './kinds.ts';
import type { PhaseSpan, PlantStats } from './plant-report.ts';

/** HTTP API request bodies (hub). Shared by the client, MCP tools and NERV. */
export const RunRequest = z
  .object({
    durationMs: z.number().int().positive().optional(),
    ml: z.number().positive().optional(),
  })
  .refine((r) => (r.durationMs === undefined) !== (r.ml === undefined), 'give exactly one of durationMs or ml');
export type RunRequest = z.infer<typeof RunRequest>;

export const SwitchRequest = z.object({
  on: z.boolean(),
  durationMinutes: z.number().int().min(1).max(1440).optional(),
});
export interface SwitchTimerView {
  id: number;
  actuatorId: string;
  roomId: string;
  on: boolean;
  setAt: number;
  dueAt: number;
}
export const ModeRequest = z.object({ mode: OperatingMode });

export const CommandResult = z.object({
  commandId: z.string(),
  ok: z.boolean(),
  error: z.string().nullable(),
  value: z.number().nullable(),
  /** Only when a switch-off or Stop all failed: the actuators it left on, which the agent keeps trying (B-047). */
  stuck: z.array(z.string()).optional(),
});
export type CommandResult = z.infer<typeof CommandResult>;

export interface AgentView {
  agentId: string;
  roomId: string | null;
  online: boolean;
  lastSeen: number | null;
  status: AgentStatus | null;
  configCurrent: boolean;
}

/** Something that needs the owner: a tank running low, a refused or aborted feed, an agent gone quiet. */
export interface Alert {
  /** Stable while the condition lasts, e.g. "probe:tank-water:below" or "feed:pot-2". */
  key: string;
  roomId: string;
  potId: string | null;
  level: 'warn' | 'bad';
  message: string;
  /** The message as a code and its values, for the client to word in the owner's language (F-104-T06). */
  text?: HubText;
  since: number;
  /** Probe alerts only (F-008-T06): the probe's kind, as `grover_overview` names it, for NERV's night class. */
  context?: { probeKind: ProbeKind };
}

/**
 * What the hub says about NERV reading `grover_alerts` (F-008-T05): the last read, and whether it is older than
 * `NERV_SILENT_MS` (the client shows a banner while it is).
 */
export interface NervWatchView {
  lastReadAt: number | null;
  silent: boolean;
}

/**
 * A notice the hub gives the owner itself while NERV is not reading its alerts (F-008-T05): `silent` once per outage
 * (listing the open serious alerts), `alert` for a serious alert raised during it, `back` when reads return. The
 * client words it in the owner's language.
 */
export interface NervNotice {
  id: number;
  at: number;
  kind: 'silent' | 'alert' | 'back';
  /** NERV's last read before the outage. */
  lastReadAt: number;
  alerts: NervNoticeAlert[];
}

/** An alert as a notice names it; a JSON column of `nerv_notices`, so it has a schema. */
export const NervNoticeAlert = z.object({ key: z.string(), since: z.number().int(), message: z.string() });
export type NervNoticeAlert = z.infer<typeof NervNoticeAlert>;

/**
 * The words of the hub's notices in one subscriber's language (F-008-T07): the client's own message templates, with
 * their `{when}`, `{list}` and `{message}` placeholders, sent with its Web Push subscription. The hub words a push with
 * them (`noticeBody`), so it holds no copy of the client's texts.
 */
const word = z.string().min(1).max(300);
export const NoticeWords = z.object({ silent: word, serious: word, noneSerious: word, newSerious: word, back: word });
export type NoticeWords = z.infer<typeof NoticeWords>;

const base64url = (max: number) =>
  z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/)
    .max(max);

/** `POST /api/push/subscriptions`: a browser's Web Push subscription (its `toJSON()`), its language and notice words. */
export const PushSubscribeRequest = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({ p256dh: base64url(200), auth: base64url(100) }),
  lang: z
    .string()
    .max(35)
    .refine((l) => {
      try {
        return Intl.getCanonicalLocales(l).length === 1;
      } catch {
        return false;
      }
    }, 'not a language tag'),
  words: NoticeWords,
});
export type PushSubscribeRequest = z.infer<typeof PushSubscribeRequest>;

/** `GET /api/push/key`: the hub's VAPID public key for `applicationServerKey`; null while push is off (no subject). */
export interface PushKey {
  publicKey: string | null;
}

export interface FeedView {
  feedId: string;
  roomId: string;
  potId: string;
  source: 'manual' | 'auto' | 'mcp';
  state: 'planned' | 'started' | 'done' | 'aborted' | 'refused';
  message: string;
  requestedAt: number;
  finishedAt: number | null;
  batchLiters: number | null;
  ml: Record<string, number> | null;
  ecBefore: number | null;
  phBefore: number | null;
  ecAfter: number | null;
  phAfter: number | null;
  /** Pot volume before the feed (L) and what the model expected after it. */
  potLitersBefore: number | null;
  expectedEc: number | null;
  expectedPh: number | null;
}

/** Live events pushed to clients over the hub WebSocket (/api/live). */
export type LiveEvent =
  | { type: 'reading'; reading: Reading }
  | { type: 'actuation'; actuation: Actuation }
  | { type: 'agent'; agent: AgentView }
  | { type: 'room'; roomId: string; mode: OperatingMode }
  | { type: 'fault'; agentId: string; subject: string; message: string; at: number }
  | { type: 'feed'; feed: FeedView }
  | { type: 'alert'; alert: Alert; cleared: boolean }
  | { type: 'nerv'; watch: NervWatchView; notice: NervNotice | null };

/** A probe's readings over a range, from `GET /api/probes/:id/stats`: every stored reading, not the downsampled ones. */
export interface ReadingStats {
  n: number;
  min: number;
  avg: number;
  max: number;
}

/** The plant page's time range (F-014): today, the last 7 or 30 days, or all its time in the tent. */
export const PlantReportRange = z.enum(['day', 'week', 'month', 'all']).default('all');
export type PlantReportRange = z.infer<typeof PlantReportRange>;

/** Everything the plant page shows (F-014), from `GET /api/plants/:id/report`. */
export interface PlantReport {
  plantId: string;
  /** Its pot (kept after harvest as history), or null if it never went into one. */
  potId: string | null;
  /** The days shown (inclusive), clamped to its time in the tent. */
  from: string;
  to: string;
  /** The same as instants in the grow's time zone: local midnight of `from`, and of the day after `to`. */
  fromMs: number;
  toMs: number;
  /** Its phases, each with its local-midnight bounds (`toMs`: the end of its last day). */
  timeline: (PhaseSpan & { fromMs: number; toMs: number })[];
  /** Its pot's readings over `from`–`to`, at most a few hundred points each. */
  series: Record<'level' | 'ec' | 'ph' | 'waterTemp', { at: number; value: number }[]>;
  /** Placed, bloom, flush, harvest and ended days; feeds at their time. */
  markers: (
    | { kind: 'placed' | 'bloom' | 'flush' | 'harvest' | 'ended'; day: string; at: number }
    | { kind: 'feed'; at: number; state: FeedView['state'] }
  )[];
  /** Over its whole time in the tent, whatever the range. */
  stats: PlantStats;
  /** Its feeds over its whole time in the tent, newest first. */
  feeds: FeedView[];
  /** Its pot's open alerts while it grows there (none once harvested or ended: they would be the next plant's). */
  alerts: Alert[];
}

/** What an API and MCP client may do (B-031): `full`, or `read` (GET only, read tools only), for a model client. */
export const ApiScope = z.enum(['full', 'read']);
export type ApiScope = z.infer<typeof ApiScope>;
/** The client a token belongs to, as `GET /api/session` answers it. */
export interface ApiClient {
  name: string;
  scope: ApiScope;
}
/** `POST /api/session`: a browser pairs once with a token from `npm run hub -- token <name>`. */
export const SessionRequest = z.object({ token: z.string().min(1).max(200) });
