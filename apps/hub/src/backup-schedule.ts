import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { localTime } from '@grover/contracts';
import type { Alerts } from './alerts.ts';
import { backupDb } from './backup.ts';
import { lastSent, OFFHOST_GRACE_MS } from './offhost.ts';

/** How often the hub looks whether today's backup is due (F-026-T01). */
export const BACKUP_CHECK_MS = 60_000;
/** Local time of day from which the daily backup runs. */
export const BACKUP_FROM_MINUTE = 3 * 60;

const NAME = /^hub-\d{4}-\d{2}-\d{2}\.sqlite$/;

/**
 * Backs the database up once a day into `dir` as `hub-<date>.sqlite` (the same `VACUUM INTO` as `npm run hub --
 * backup`) and keeps the newest `keep` copies. A failed backup is logged and raises the hub alert `backup`, which
 * stays until a later backup works; the next check retries. The alert belongs to no room (`roomId` is empty): NERV
 * reads it over MCP.
 */
export class BackupSchedule {
  private readonly alerts: Alerts;
  private readonly dbPath: string;
  private readonly dir: string;
  private readonly keep: number;
  private readonly timezone: string;
  private readonly now: () => number;
  private interval: ReturnType<typeof setInterval> | null = null;

  constructor(
    alerts: Alerts,
    opts: { dbPath: string; dir: string; keep: number; timezone: string; now?: () => number },
  ) {
    this.alerts = alerts;
    this.dbPath = opts.dbPath;
    this.dir = opts.dir;
    this.keep = opts.keep;
    this.timezone = opts.timezone;
    this.now = opts.now ?? Date.now;
  }

  /** Checks at once (a backup missed while the hub was down) and then every minute. */
  start(): void {
    this.check();
    this.interval = setInterval(() => this.check(), BACKUP_CHECK_MS);
    this.interval.unref();
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
  }

  /** Backs up when it is past 03:00 and today has no copy yet, then prunes; checks the off-host copy each time. */
  check(): void {
    this.checkOffhost();
    const at = new Date(this.now());
    if (localTime(at, this.timezone).minuteOfDay < BACKUP_FROM_MINUTE) return;
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: this.timezone }).format(at);
    const file = join(this.dir, `hub-${date}.sqlite`);
    if (existsSync(file)) return;
    try {
      mkdirSync(this.dir, { recursive: true });
      backupDb(this.dbPath, file);
    } catch (err) {
      // A part-written copy would stop today's retries and count as a kept copy.
      try {
        rmSync(file, { force: true });
      } catch {
        // Unwritable folder: nothing was written there either.
      }
      const reason = (err as Error).message;
      console.error(`grover hub: backup to ${file} failed: ${reason}`);
      this.alerts.raise({
        key: 'backup',
        roomId: '',
        potId: null,
        level: 'bad',
        message: `The daily backup failed: ${reason}. The hub tries again every minute; the last good copy is in ${this.dir}.`,
        text: { code: 'alert.backupFailed', params: { reason, dir: this.dir } },
      });
      return;
    }
    this.alerts.clear('backup');
    // Pruning after a good copy: a failure here leaves an extra copy, not a failed backup.
    try {
      const old = readdirSync(this.dir)
        .filter((f) => NAME.test(f))
        .sort();
      for (const f of old.slice(0, Math.max(0, old.length - this.keep))) rmSync(join(this.dir, f), { force: true });
    } catch (err) {
      console.error(`grover hub: pruning old backups in ${this.dir} failed: ${(err as Error).message}`);
    }
  }

  /**
   * Once a copy has gone off-host (F-026-T04), raises `backup-offhost` while none has left for 36 hours, and clears it
   * when one does. A hub whose copies never left (no Mac pulling them) raises nothing.
   */
  private checkOffhost(): void {
    let sent: { name: string; at: number } | null;
    try {
      sent = lastSent(this.dir);
    } catch (err) {
      console.error(`grover hub: reading the off-host record in ${this.dir} failed: ${(err as Error).message}`);
      return;
    }
    if (!sent || this.now() - sent.at <= OFFHOST_GRACE_MS) {
      this.alerts.clear('backup-offhost');
      return;
    }
    const since = new Date(sent.at).toISOString().slice(0, 10);
    this.alerts.raise({
      key: 'backup-offhost',
      roomId: '',
      potId: null,
      level: 'warn',
      message: `No backup copy has left the Pi since ${since} (${sent.name}): check the Mac's copy job and the home backup drive. The Mac retries at its next run.`,
      text: { code: 'alert.backupOffhost', params: { since, name: sent.name } },
    });
  }
}
