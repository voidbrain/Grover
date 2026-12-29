import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Alerts } from '../src/alerts.ts';
import { BackupSchedule } from '../src/backup-schedule.ts';
import { restoreDb } from '../src/backup.ts';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { startHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-026-T02: the restore drill. The newest scheduled copy restores into a fresh data folder and a hub starts on it.

const DAY = 24 * 60 * 60_000;
const dirs: string[] = [];
after(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
const dir = () => {
  const folder = mkdtempSync(join(tmpdir(), 'grover-restore-'));
  dirs.push(folder);
  return folder;
};

test('the newest scheduled copy restores into a fresh folder and a hub starts with the same rooms and readings', async () => {
  const folder = dir();
  const dbPath = join(folder, 'hub.sqlite');
  const store = new Store(openDb(dbPath));
  seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  store.addReading({ probeId: 'ph-1', at: clock.now, value: 6.1 });
  const backups = join(folder, 'backups');
  const schedule = new BackupSchedule(new Alerts(store, new Bus(), () => clock.now), {
    dbPath,
    dir: backups,
    keep: 7,
    timezone: 'UTC',
    now: () => clock.now,
  });
  schedule.check(); // day 1
  store.addReading({ probeId: 'ph-1', at: clock.now + 1, value: 6.2 });
  clock.now += DAY;
  schedule.check(); // day 2: the newest copy holds both readings
  const rooms = store.listRooms().map((r) => r.id);
  const readings = store.readings('ph-1', 0);
  store.db.close();

  const newest = readdirSync(backups).sort().at(-1)!;
  assert.equal(newest, 'hub-2026-12-08.sqlite');

  const fresh = join(dir(), 'data', 'hub.sqlite');
  restoreDb(join(backups, newest), fresh);

  const hub = await startHub(
    loadConfig({ dbPath: fresh, httpPort: 0, mqttPort: 0, clientDir: '/nonexistent', timezone: 'UTC' }),
  );
  try {
    assert.deepEqual(
      hub.store.listRooms().map((r) => r.id),
      rooms,
    );
    assert.deepEqual(hub.store.readings('ph-1', 0), readings);
    assert.equal(readings.length, 2);
  } finally {
    await hub.close();
  }
});

test('an empty or corrupt copy is refused with a message and leaves no database behind', () => {
  const folder = dir();
  const empty = join(folder, 'empty.sqlite');
  writeFileSync(empty, '');
  const corrupt = join(folder, 'corrupt.sqlite');
  writeFileSync(corrupt, 'this is not a sqlite database, only text that looks like a copy');
  for (const [copy, message] of [
    [empty, /empty/],
    [corrupt, /not a valid Grover database/],
    [join(folder, 'missing.sqlite'), /no backup at/],
  ] as const) {
    const target = join(folder, 'data', 'hub.sqlite');
    assert.throws(() => restoreDb(copy, target), message, copy);
    assert.equal(existsSync(target), false, `${copy} left a database behind`);
  }
});

test('a restore never overwrites a database that exists', () => {
  const folder = dir();
  const dbPath = join(folder, 'hub.sqlite');
  new Store(openDb(dbPath)).db.close();
  const target = join(folder, 'data', 'hub.sqlite');
  mkdirSync(join(folder, 'data'));
  writeFileSync(target, 'keep me');
  assert.throws(() => restoreDb(dbPath, target), /already exists/);
});

test('a restore refuses a folder that still holds WAL side files, and a copy from no or a newer schema', () => {
  const folder = dir();
  const copy = join(folder, 'copy.sqlite');
  new Store(openDb(copy)).db.close();
  for (const side of ['-wal', '-shm']) {
    const data = join(dir(), 'hub.sqlite');
    writeFileSync(data + side, 'left by a crashed hub');
    assert.throws(() => restoreDb(copy, data), /move it aside/, side);
    assert.equal(existsSync(data), false);
  }
  for (const version of [0, 999]) {
    const odd = join(folder, `v${version}.sqlite`);
    const db = openDb(odd);
    db.exec(`UPDATE schema_version SET version = ${version}`);
    db.close();
    assert.throws(() => restoreDb(odd, join(dir(), 'hub.sqlite')), /not a valid Grover database/, `version ${version}`);
  }
});
