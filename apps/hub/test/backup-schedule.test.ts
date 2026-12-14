import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Alerts } from '../src/alerts.ts';
import { BackupSchedule } from '../src/backup-schedule.ts';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-026-T01: the hub backs itself up daily and keeps the last N copies, with a fake clock.

const DAY = 24 * 60 * 60_000;

function rig(keep: number) {
  const folder = mkdtempSync(join(tmpdir(), 'grover-backup-schedule-'));
  const dbPath = join(folder, 'hub.sqlite');
  const store = new Store(openDb(dbPath));
  seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  const alerts = new Alerts(store, new Bus(), () => clock.now);
  const dir = join(folder, 'backups');
  const schedule = new BackupSchedule(alerts, { dbPath, dir, keep, timezone: 'UTC', now: () => clock.now });
  const copies = () => (existsSync(dir) ? readdirSync(dir).sort() : []);
  const done = () => {
    store.db.close();
    rmSync(folder, { recursive: true, force: true });
  };
  return { clock, alerts, dir, schedule, copies, done };
}

test('one copy per day, and at most N of them: the oldest go first', () => {
  const r = rig(3);
  try {
    for (let day = 0; day < 5; day++) {
      r.schedule.check();
      r.schedule.check(); // a second check the same day adds nothing
      assert.equal(r.copies().length, Math.min(day + 1, 3));
      r.clock.now += DAY;
    }
    assert.deepEqual(r.copies(), ['hub-2026-12-09.sqlite', 'hub-2026-12-10.sqlite', 'hub-2026-12-11.sqlite']);
  } finally {
    r.done();
  }
});

test('the backup waits for 03:00 local time', () => {
  const r = rig(7);
  try {
    r.clock.now = Date.parse('2026-12-07T02:59:00Z');
    r.schedule.check();
    assert.deepEqual(r.copies(), []);
    r.clock.now = Date.parse('2026-12-07T03:00:00Z');
    r.schedule.check();
    assert.deepEqual(r.copies(), ['hub-2026-12-07.sqlite']);
  } finally {
    r.done();
  }
});

test('a failed backup is logged, raises an alert, and clears when a later one works', (t) => {
  const r = rig(7);
  try {
    const log = t.mock.method(console, 'error', () => {});
    r.schedule.check();
    chmodSync(r.dir, 0o500); // the folder takes no new file
    r.clock.now += DAY;
    r.schedule.check();
    assert.equal(log.mock.callCount(), 1);
    const alert = r.alerts.list().find((a) => a.key === 'backup');
    assert.equal(alert?.level, 'bad');
    assert.match(alert!.message, /backup failed/i);
    chmodSync(r.dir, 0o700);
    r.schedule.check();
    assert.equal(
      r.alerts.list().find((a) => a.key === 'backup'),
      undefined,
    );
    assert.equal(r.copies().length, 2);
  } finally {
    chmodSync(r.dir, 0o700);
    r.done();
  }
});

test('building the schedule creates no folder; the first backup does', () => {
  const r = rig(7);
  try {
    assert.equal(existsSync(r.dir), false);
    r.schedule.check();
    assert.deepEqual(r.copies(), ['hub-2026-12-07.sqlite']);
  } finally {
    r.done();
  }
});

test('GROVER_BACKUP_KEEP must be a whole number of at least 1', () => {
  for (const backupKeep of [0, -1, 1.5, Number.NaN])
    assert.throws(() => loadConfig({ backupKeep }), /GROVER_BACKUP_KEEP/, String(backupKeep));
  assert.equal(loadConfig({ backupKeep: 1 }).backupKeep, 1);
});
