import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Service, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Language } from './language';
import { Notices } from './nerv-notice';
import type {
  ApiClient,
  Actuation,
  Actuator,
  AgentView,
  Breeder,
  Plant,
  PlantReport,
  ReadingStats,
  PlantReportRange,
  Strain,
  Calendar,
  CommandResult,
  Alert,
  FeedView,
  LiveEvent,
  NervWatchView,
  OperatingMode,
  Phase,
  Pot,
  Probe,
  ProbeKind,
  Reading,
  Room,
  Schedule,
  SwitchTimerView,
} from '@grover/contracts';

export type FeedPreview =
  | {
      ok: true;
      batchLiters: number;
      ml: Record<string, number>;
      notes: string[];
      ec: number | null;
      ph: number | null;
      potLitersBefore: number;
      expected: { ec: number | null; ph: number | null };
    }
  | { ok: false; reason: string; ec: number | null; ph: number | null };

export interface Snapshot {
  rooms: (Room & {
    phase: { phase: Phase; day: number } | null;
    /** Set to follow the calendar but with no phase to follow: its own schedules run. */
    lightFallback: boolean;
    /** The light when it follows the grow calendar (null: the tent's own schedules). */
    light: {
      hours: number;
      phaseName: string;
      plantId: string | null;
      potId: string | null;
      picked: boolean;
      rule: { kind: string; from?: string; to?: string };
    } | null;
  })[];
  pots: Pot[];
  probes: Probe[];
  actuators: Actuator[];
  schedules: Schedule[];
  calendars: Calendar[];
  agents: AgentView[];
  latest: Reading[];
  alerts: Alert[];
  /** Whether NERV reads the alerts (F-008-T05); absent in a snapshot cached before it. */
  nerv?: NervWatchView;
  timers?: SwitchTimerView[];
  feeds: FeedView[];
  /** The phase each pot is fed for: its plant's own, or the tent's (null: none). */
  potPhases: Record<string, { phase: Phase; day: number; source: 'plant' | 'tent'; plantId: string | null } | null>;
  breeders: Breeder[];
  strains: Strain[];
  plants: Plant[];
  probeKinds: Record<ProbeKind, { unit: string; min: number; max: number; title: string }>;
}

const CACHE_KEY = 'grover.snapshot';

function readCache(): Snapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

/**
 * The client's view of the hub: one snapshot, kept current by the live WebSocket.
 * When the hub is unreachable the last snapshot stays on screen and actions are disabled.
 */
@Service()
export class Hub {
  private readonly http = inject(HttpClient);
  private readonly notices = inject(Notices);
  private readonly lang = inject(Language);
  private socket: WebSocket | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;

  readonly snapshot = signal<Snapshot | null>(readCache());
  readonly connected = signal(false);
  readonly lastError = signal<string | null>(null);
  readonly busy = signal<ReadonlySet<string>>(new Set());
  /** Actuators currently on, per the agents' reports and live actuations. */
  readonly active = signal<ReadonlySet<string>>(new Set());
  readonly recent = signal<Actuation[]>([]);

  /** Why the hub refused this device (B-031): no token yet, or one it does not know; null when paired. */
  readonly unpaired = signal<'missing' | 'wrong' | null>(null);

  readonly latest = computed(() => new Map((this.snapshot()?.latest ?? []).map((r) => [r.probeId, r])));
  readonly rooms = computed(() => this.snapshot()?.rooms ?? []);

  constructor() {
    // The dashboard link (`npm run hub -- token <name>`) carries the token after `#token=`: pair once, then forget it.
    const linked = /^#token=([\w-]+)$/.exec(location.hash)?.[1];
    if (linked) {
      history.replaceState(null, '', location.pathname + location.search);
      // The live socket opens once the cookie is set, so it does not wait for a retry.
      void this.pair(linked).then(() => this.connect());
    } else {
      void this.refresh();
      // Each visit renews the cookie on the hub, so a paired device stays paired.
      this.http.get('/api/session').subscribe({ error: () => undefined });
      this.connect();
    }
    inject(DestroyRef).onDestroy(() => {
      if (this.retry) clearTimeout(this.retry);
      this.socket?.close();
    });
  }

  async refresh(): Promise<void> {
    try {
      const snap = await firstValueFrom(this.http.get<Snapshot>('/api/snapshot'));
      this.snapshot.set(snap);
      this.active.set(new Set(snap.agents.flatMap((a) => (a.online ? (a.status?.active ?? []) : []))));
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
      } catch {
        /* storage unavailable: fine */
      }
    } catch (err) {
      this.connected.set(false);
      if (err instanceof HttpErrorResponse && err.status === 401)
        this.unpaired.set((err.error as { reason?: string } | null)?.reason === 'wrong' ? 'wrong' : 'missing');
    }
  }

  /** Pairs this browser: the hub keeps the token in an HttpOnly cookie, so it is never typed again here. */
  async pair(token: string): Promise<void> {
    try {
      await firstValueFrom(this.http.post<ApiClient>('/api/session', { token: token.trim() }));
    } catch {
      this.unpaired.set('wrong');
      return;
    }
    this.unpaired.set(null);
    await this.refresh();
  }

  private connect(): void {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live`;
    const ws = new WebSocket(url);
    this.socket = ws;
    ws.onopen = () => {
      this.connected.set(true);
      void this.refresh();
    };
    ws.onmessage = (msg) => this.apply(JSON.parse(String(msg.data)) as LiveEvent);
    ws.onclose = () => {
      this.connected.set(false);
      this.retry = setTimeout(() => this.connect(), 3000);
    };
  }

  private apply(ev: LiveEvent): void {
    const snap = this.snapshot();
    if (!snap) return;
    switch (ev.type) {
      case 'reading':
        this.snapshot.set({
          ...snap,
          latest: [...snap.latest.filter((r) => r.probeId !== ev.reading.probeId), ev.reading],
        });
        break;
      case 'actuation': {
        const next = new Set(this.active());
        if (ev.actuation.state === 'on') next.add(ev.actuation.actuatorId);
        else {
          next.delete(ev.actuation.actuatorId);
          this.endPending(ev.actuation.actuatorId);
        }
        this.active.set(next);
        this.recent.update((list) => [ev.actuation, ...list].slice(0, 30));
        break;
      }
      case 'agent':
        this.snapshot.set({
          ...snap,
          agents: [...snap.agents.filter((a) => a.agentId !== ev.agent.agentId), ev.agent],
        });
        break;
      case 'room':
        this.snapshot.set({
          ...snap,
          rooms: snap.rooms.map((r) => (r.id === ev.roomId ? { ...r, mode: ev.mode } : r)),
        });
        break;
      case 'feed':
        this.snapshot.set({ ...snap, feeds: [ev.feed, ...snap.feeds.filter((f) => f.feedId !== ev.feed.feedId)] });
        break;
      case 'alert':
        this.snapshot.set({
          ...snap,
          alerts: ev.cleared
            ? snap.alerts.filter((a) => a.key !== ev.alert.key)
            : [ev.alert, ...snap.alerts.filter((a) => a.key !== ev.alert.key)],
        });
        break;
      case 'fault':
        this.lastError.set(`${ev.subject}: ${ev.message}`);
        break;
      case 'nerv':
        this.snapshot.set({ ...snap, nerv: ev.watch });
        if (ev.notice) void this.notices.show(ev.notice);
        break;
    }
  }

  agentFor(room: Room): AgentView | null {
    return this.snapshot()?.agents.find((a) => a.agentId === room.agentId) ?? null;
  }

  // ── actions ──────────────────────────────────────────────────────────────
  private async act<T>(key: string, call: () => Promise<T>): Promise<T | null> {
    this.busy.update((s) => new Set(s).add(key));
    this.lastError.set(null);
    try {
      const out = await call();
      const result = out as Partial<CommandResult> | null;
      if (result && result.ok === false) this.lastError.set(result.error ?? this.lang.t('shell.agentRefused'));
      return out;
    } catch (err) {
      const e = err as HttpErrorResponse;
      this.lastError.set(this.lang.hub(e.error?.error ?? e.message, e.error?.text));
      return null;
    } finally {
      this.busy.update((s) => {
        const n = new Set(s);
        n.delete(key);
        return n;
      });
    }
  }

  read(probeId: string) {
    return this.act(`probe:${probeId}`, () =>
      firstValueFrom(this.http.post<CommandResult>(`/api/probes/${probeId}/read`, {})),
    );
  }
  /**
   * Pumps asked to run and not yet reported off: their Run stays disabled (B-005). The request itself ends as
   * soon as the Pi queues the run; the "off" actuation (or a time limit, if that report is lost) ends it here.
   */
  readonly pendingRuns = signal<ReadonlySet<string>>(new Set());
  private readonly pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private endPending(actuatorId: string): void {
    clearTimeout(this.pendingTimers.get(actuatorId));
    this.pendingTimers.delete(actuatorId);
    this.pendingRuns.update((s) => {
      const n = new Set(s);
      n.delete(actuatorId);
      return n;
    });
  }

  /** Runs a pump; `limitMs` is how long to keep its Run disabled at most (its run cap plus queue time). */
  async run(actuatorId: string, body: { durationMs: number } | { ml: number }, limitMs = 120_000) {
    this.pendingRuns.update((s) => new Set(s).add(actuatorId));
    this.pendingTimers.set(
      actuatorId,
      setTimeout(() => this.endPending(actuatorId), limitMs),
    );
    const result = await this.act(`act:${actuatorId}`, () =>
      firstValueFrom(this.http.post<CommandResult>(`/api/actuators/${actuatorId}/run`, body)),
    );
    if (!result?.ok) this.endPending(actuatorId);
    return result;
  }
  /** Switches; with `durationMinutes` the hub switches it back after that time. */
  async switch(actuatorId: string, on: boolean, durationMinutes?: number) {
    const result = await this.act(`act:${actuatorId}`, () =>
      firstValueFrom(
        this.http.post<CommandResult>(
          `/api/actuators/${actuatorId}/switch`,
          durationMinutes === undefined ? { on } : { on, durationMinutes },
        ),
      ),
    );
    // Also when it failed: the hub ends the timer that was open before it asks the agent.
    await this.refreshTimers();
    return result;
  }
  /**
   * A switch opens, replaces or cancels a timer, which no live event reports. Only the timers are taken: the agent's
   * status in the snapshot may be older than the switch just made.
   */
  private async refreshTimers(): Promise<void> {
    try {
      const { timers } = await firstValueFrom(this.http.get<Snapshot>('/api/snapshot'));
      this.snapshot.update((s) => s && { ...s, timers });
    } catch {
      /* The switch was made; the next refresh shows its timer. */
    }
  }
  cancelTimer(actuatorId: string) {
    return this.act(`timer:${actuatorId}`, async () => {
      const res = await firstValueFrom(this.http.delete<{ cancelled: boolean }>(`/api/actuators/${actuatorId}/timer`));
      await this.refresh();
      return res;
    });
  }
  stop(roomId: string) {
    return this.act(`room:${roomId}`, () =>
      firstValueFrom(this.http.post<CommandResult>(`/api/rooms/${roomId}/stop`, {})),
    );
  }
  /**
   * Dismisses the warning under this alert key: an agent that lost its tent may still be running (B-043), or an output
   * deleted with its agent may still be on (B-054).
   */
  dismiss(alertKey: string) {
    const [kind, id] = alertKey.split(':') as [string, string];
    const path = kind === 'agent' ? 'agents' : 'actuators';
    return this.act(alertKey, async () => {
      await firstValueFrom(this.http.delete(`/api/${path}/${encodeURIComponent(id)}/warning`));
      await this.refresh();
    });
  }
  setMode(roomId: string, mode: OperatingMode) {
    return this.act(`room:${roomId}`, () => firstValueFrom(this.http.put<Room>(`/api/rooms/${roomId}/mode`, { mode })));
  }
  /** What a feed of this pot would mix now, or why it would be refused. */
  feedPreview(potId: string) {
    return firstValueFrom(this.http.get<FeedPreview>(`/api/pots/${potId}/feed`));
  }
  feed(potId: string) {
    return this.act(`feed:${potId}`, async () => {
      const feed = await firstValueFrom(this.http.post<FeedView>(`/api/pots/${potId}/feed`, {}));
      if (feed.state === 'refused') this.lastError.set(this.lang.t('shell.feedRefused', { reason: feed.message }));
      return feed;
    });
  }
  takeCuttings(plantId: string, count: number) {
    return this.act(`plant:${plantId}`, async () => {
      const r = await firstValueFrom(
        this.http.post<{ plants: Plant[]; warning: string | null }>(`/api/plants/${plantId}/cuttings`, { count }),
      );
      await this.refresh();
      if (r.warning) this.lastError.set(this.lang.t('shell.cuttingsNote', { note: r.warning }));
      return r;
    });
  }
  markBloom(plantId: string) {
    return this.act(`plant:${plantId}`, async () => {
      const r = await firstValueFrom(this.http.post<Plant>(`/api/plants/${plantId}/bloom`, {}));
      await this.refresh();
      return r;
    });
  }
  markFlush(plantId: string) {
    return this.act(`plant:${plantId}`, async () => {
      const r = await firstValueFrom(this.http.post<Plant>(`/api/plants/${plantId}/flush`, {}));
      await this.refresh();
      return r;
    });
  }
  harvest(plantId: string) {
    return this.act(`plant:${plantId}`, async () => {
      const r = await firstValueFrom(this.http.post<Plant>(`/api/plants/${plantId}/harvest`, {}));
      await this.refresh();
      return r;
    });
  }
  endPlant(plantId: string) {
    return this.act(`plant:${plantId}`, async () => {
      const r = await firstValueFrom(this.http.post<Plant>(`/api/plants/${plantId}/end`, {}));
      await this.refresh();
      return r;
    });
  }
  place(potId: string, plantId: string) {
    return this.act(`pot:${potId}`, async () => {
      const r = await firstValueFrom(this.http.post<Plant>(`/api/pots/${potId}/place`, { plantId }));
      await this.refresh();
      return r;
    });
  }
  /** The driver's value before calibration (not stored), with the compensating temperature. */
  readRaw(probeId: string) {
    return firstValueFrom(this.http.post<{ raw: number; tempC: number | null }>(`/api/probes/${probeId}/read-raw`, {}));
  }
  plantReport(plantId: string, range: PlantReportRange) {
    return firstValueFrom(this.http.get<PlantReport>(`/api/plants/${plantId}/report`, { params: { range } }));
  }
  readings(probeId: string, since: number) {
    return firstValueFrom(this.http.get<Reading[]>(`/api/probes/${probeId}/readings`, { params: { since } }));
  }
  /** Over every stored reading in the range, so a spike between two downsampled readings counts (B-028). */
  readingStats(probeId: string, since: number) {
    return firstValueFrom(this.http.get<ReadingStats | null>(`/api/probes/${probeId}/stats`, { params: { since } }));
  }
}
