import { formatHHMM, localTime, scheduleOnDay, windowActive, type Schedule } from '@grover/contracts';
import { AgentOffline, CommandTimeout } from './agents.ts';
import type { Alerts } from './alerts.ts';
import type { Commands } from './commands.ts';
import type { Store, SwitchTimer } from './store.ts';

/** How often the hub looks for timed switches that are due (F-028). */
export const TIMER_CHECK_MS = 60_000;

/**
 * Reverts timed switches (F-028, docs/DESIGN.md "Timed switch"). The timers live in the hub's database, so a revert
 * happens whether or not NERV is online, and one that fell due while the hub was down runs at the first check after
 * a restart. A revert follows what the actuator's schedule says at that moment (the grow calendar for a light); an
 * actuator with no schedule goes back to its state before the timer. An agent that does not answer is retried every
 * check, with an alert (`timer:<actuatorId>`) until the revert lands, and so is a revert that left the output on
 * (alert `stuck:<actuatorId>`, from the agent's status); any other refusal closes the timer with it.
 */
export class Timers {
  private readonly store: Store;
  private readonly commands: Commands;
  private readonly alerts: Alerts;
  private readonly schedules: (roomId: string) => Schedule[];
  private readonly timezone: string;
  private readonly now: () => number;
  private interval: ReturnType<typeof setInterval> | null = null;
  private checking: Promise<void> | null = null;

  constructor(
    store: Store,
    commands: Commands,
    alerts: Alerts,
    opts: { schedules: (roomId: string) => Schedule[]; timezone: string; now?: () => number },
  ) {
    this.store = store;
    this.commands = commands;
    this.alerts = alerts;
    this.schedules = opts.schedules;
    this.timezone = opts.timezone;
    this.now = opts.now ?? Date.now;
  }

  /** Checks at once (a revert overdue from before a restart) and then every minute. */
  start(): void {
    void this.check();
    this.interval = setInterval(() => void this.check(), TIMER_CHECK_MS);
    this.interval.unref();
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
  }

  /** Reverts every open timer that is due. One check at a time. */
  check(): Promise<void> {
    if (!this.checking) this.checking = this.checkDue().finally(() => (this.checking = null));
    return this.checking;
  }

  private async checkDue(): Promise<void> {
    for (const t of this.store.openTimers()) if (t.dueAt <= this.now()) await this.revert(t);
  }

  private async revert(t: SwitchTimer): Promise<void> {
    const key = `timer:${t.actuatorId}`;
    let target = t.beforeOn;
    try {
      target = this.wanted(t);
      const res = await this.commands.switch(t.actuatorId, target, 'timer');
      if (res.stuck) {
        // The agent answered, but the output is still on: not reverted yet. The `stuck:` alert names it (B-047).
        this.store.timerFailed(t.id);
        this.alerts.clear(key);
        return;
      }
      this.commands.closeTimer(
        t.id,
        t.roomId,
        res.ok ? `reverted: ${target ? 'on' : 'off'}` : `not reverted: ${res.error}`,
      );
      this.alerts.clear(key);
    } catch (err) {
      if (err instanceof AgentOffline || err instanceof CommandTimeout) {
        this.store.timerFailed(t.id);
        let name = t.actuatorId;
        try {
          name = this.store.getActuator(t.actuatorId).name;
        } catch {
          // Deleted meanwhile: the id names it.
        }
        const due = formatHHMM(localTime(new Date(t.dueAt), this.timezone).minuteOfDay);
        this.alerts.raise({
          key,
          roomId: t.roomId,
          potId: null,
          level: 'warn',
          message: `${name} should have switched ${target ? 'on' : 'off'} at ${due}, but the agent did not answer: retrying every minute.`,
          text: { code: target ? 'alert.timerLateOn' : 'alert.timerLateOff', params: { actuator: name, due } },
        });
        return;
      }
      this.commands.closeTimer(t.id, t.roomId, `not reverted: ${(err as Error).message}`);
      this.alerts.clear(key);
    }
  }

  /** What the actuator's schedules say now, as the agent would apply them; its state before the timer without one. */
  private wanted(t: SwitchTimer): boolean {
    const a = this.store.getActuator(t.actuatorId);
    const room = this.store.getRoom(t.roomId);
    const { day, minuteOfDay } = localTime(new Date(this.now()), this.timezone);
    const allowed = room.mode === 'normal' || a.kind === 'light';
    let windows = false;
    let on = false;
    for (const s of this.schedules(t.roomId)) {
      if (!s.enabled || s.target.type !== 'actuator' || s.target.actuatorId !== a.id) continue;
      const onDay = scheduleOnDay(s, day, minuteOfDay);
      if (s.rule.kind === 'dark' && onDay) return false;
      if (s.rule.kind !== 'window') continue;
      windows = true;
      if (allowed && onDay && windowActive(s.rule, minuteOfDay)) on = true;
    }
    return windows ? on : t.beforeOn;
  }
}
