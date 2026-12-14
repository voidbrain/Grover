import { localTime, type Alert, type NervNotice, type NervWatchView } from '@grover/contracts';
import type { Alerts } from './alerts.ts';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

/** No `grover_alerts` call for this long means NERV has stopped reading (🚦 Coordinator SOLUTION.md, "N = 30 minutes"). */
export const NERV_SILENT_MS = 30 * 60_000;
const CHECK_MS = 60_000;
const QUIET_FROM = 22 * 60;
const QUIET_TO = 7 * 60;

/**
 * Serious or minor at night, by the grover table of 🚦 Coordinator SOLUTION.md ("Night classes per producer"), the
 * same split NERV applies: pH or EC out of range, a feed stopped partway and a timed switch not reverted are serious;
 * another probe kind, a refused feed and an offline agent are minor; any other shape, or a probe without a kind, is
 * serious.
 */
export function seriousAtNight(a: Alert): boolean {
  if (a.key.startsWith('probe:')) {
    const kind = a.context?.probeKind;
    return kind === undefined || kind === 'ph' || kind === 'ec';
  }
  if (a.key.startsWith('feed:')) return a.level === 'bad';
  if (a.key.startsWith('agent:')) return false;
  return true;
}

/**
 * Tells the owner when NERV stops reading Grover's alerts (F-008-T05, SOLUTION.md "Heartbeat and producer fallback").
 * Every `grover_alerts` call is NERV's heartbeat, stored durably. After `NERV_SILENT_MS` without one: the client's
 * banner at once, and one notice listing the open serious alerts, at once if one is serious, otherwise not before
 * 07:00 during quiet hours (22:00 to 07:00). A serious alert raised during the outage gets its own notice; one notice
 * when reads return. Alerts are never touched: what NERV has not read stays open for its next read.
 */
export class NervWatch {
  private readonly store: Store;
  private readonly bus: Bus;
  private readonly alerts: Alerts;
  private readonly timezone: string;
  private readonly now: () => number;
  private readonly off: () => void;
  private interval: ReturnType<typeof setInterval> | null = null;
  private silent = false;

  constructor(store: Store, bus: Bus, alerts: Alerts, opts: { timezone: string; now?: () => number }) {
    this.store = store;
    this.bus = bus;
    this.alerts = alerts;
    this.timezone = opts.timezone;
    this.now = opts.now ?? Date.now;
    this.silent = this.view().silent;
    this.off = bus.on((ev) => {
      if (ev.type === 'alert' && !ev.cleared) this.check();
    });
  }

  start(): void {
    this.check();
    this.interval = setInterval(() => this.check(), CHECK_MS);
    this.interval.unref();
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.off();
  }

  view(): NervWatchView {
    const lastReadAt = this.store.nervLastRead();
    return { lastReadAt, silent: lastReadAt !== null && this.now() - lastReadAt >= NERV_SILENT_MS };
  }

  /** NERV read the alerts. */
  read(): void {
    const before = this.store.nervLastRead();
    const wasSilent = this.view().silent;
    this.store.setNervLastRead(this.now());
    this.silent = false;
    if (before !== null && this.told(before)) this.notice('back', before, []);
    else if (wasSilent) this.publish(null);
  }

  check(): void {
    const view = this.view();
    if (!view.silent || view.lastReadAt === null) return;
    const changed = !this.silent;
    this.silent = true;
    const lastRead = view.lastReadAt;
    const serious = this.alerts.list().filter(seriousAtNight);
    let sent = false;
    if (!this.told(lastRead)) {
      if (serious.length > 0 || !this.quiet()) {
        this.notice('silent', lastRead, serious);
        sent = true;
      }
    } else {
      const named = new Set(
        this.store.nervNotices(lastRead).flatMap((n) => n.alerts.map((a) => `${a.key}@${a.since}`)),
      );
      for (const a of serious) {
        if (named.has(`${a.key}@${a.since}`)) continue;
        this.notice('alert', lastRead, [a]);
        sent = true;
      }
    }
    if (changed && !sent) this.publish(null);
  }

  /** Whether the owner has been told of the outage that followed the read at `lastRead` (and not yet of its end). */
  private told(lastRead: number): boolean {
    const notices = this.store.nervNotices(lastRead);
    return notices.length > 0 && notices.at(-1)!.kind !== 'back';
  }

  private quiet(): boolean {
    const { minuteOfDay } = localTime(new Date(this.now()), this.timezone);
    return minuteOfDay >= QUIET_FROM || minuteOfDay < QUIET_TO;
  }

  /** Stores a notice and sends it to the client, which shows it as a system notification. */
  private notice(kind: NervNotice['kind'], lastReadAt: number, alerts: Alert[]): void {
    const notice = this.store.addNervNotice({
      at: this.now(),
      kind,
      lastReadAt,
      alerts: alerts.map(({ key, since, message }) => ({ key, since, message })),
    });
    this.publish(notice);
  }

  private publish(notice: NervNotice | null): void {
    this.bus.emit({ type: 'nerv', watch: this.view(), notice });
  }
}
