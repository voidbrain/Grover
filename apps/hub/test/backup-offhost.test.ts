import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Alerts } from '../src/alerts.ts';
import { BackupSchedule } from '../src/backup-schedule.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-026-T04: once a copy has gone off-host (the Mac pulls it, docs/decisions/off-host-backup.md), the hub raises the
// alert `backup-offhost` when none has left for 36 hours, and clears it when one does. Fake clock, invented data.

const HOUR = 60 * 60_000;

function rig() {
  const folder = mkdtempSync(join(tmpdir(), 'grover-backup-offhost-'));
  const dbPath = join(folder, 'hub.sqlite');
  const store = new Store(openDb(dbPath));
  seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  const alerts = new Alerts(store, new Bus(), () => clock.now);
  const dir = join(folder, 'backups');
  const schedule = new BackupSchedule(alerts, { dbPath, dir, keep: 7, timezone: 'UTC', now: () => clock.now });
  /** What the Mac's pull records on the Pi after it saved a copy (`npm run hub -- backup-sent <name>`). */
  const sent = (name: string, at: number) =>
    writeFileSync(join(dir, 'offhost-sent.json'), JSON.stringify({ name, at }) + '\n');
  const done = () => {
    store.db.close();
    rmSync(folder, { recursive: true, force: true });
  };
  return { clock, alerts, schedule, sent, done };
}

test('no off-host copy for 36 hours raises backup-offhost; the next copy that leaves clears it', () => {
  const r = rig();
  try {
    r.schedule.check();
    r.sent('hub-2026-12-07.sqlite', r.clock.now);
    r.clock.now += 35 * HOUR;
    r.schedule.check();
    assert.equal(
      r.alerts.list().find((a) => a.key === 'backup-offhost'),
      undefined,
      'within 36 hours: no alert',
    );

    r.clock.now += 2 * HOUR; // the destination failed: nothing left for 37 hours
    r.schedule.check();
    const alert = r.alerts.list().find((a) => a.key === 'backup-offhost');
    assert.ok(alert, 'a failed destination raises the alert');
    assert.equal(alert.level, 'warn');
    assert.equal(alert.roomId, '');
    assert.match(alert.message, /2026-12-07/);
    assert.match(alert.message, /copy job and the home backup drive/);

    r.sent('hub-2026-12-08.sqlite', r.clock.now); // the next run worked
    r.schedule.check();
    assert.equal(
      r.alerts.list().find((a) => a.key === 'backup-offhost'),
      undefined,
      'cleared',
    );
  } finally {
    r.done();
  }
});

test('a hub whose copies never left raises nothing: off-host copying is not set up', () => {
  const r = rig();
  try {
    for (let day = 0; day < 4; day++) {
      r.schedule.check();
      r.clock.now += 24 * HOUR;
    }
    assert.equal(
      r.alerts.list().find((a) => a.key === 'backup-offhost'),
      undefined,
    );
  } finally {
    r.done();
  }
});
