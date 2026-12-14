import { copyFileSync, constants, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from './db.ts';

/**
 * Writes a consistent copy of the hub database to `file` with SQLite `VACUUM INTO`, safe while the hub runs.
 * Refuses a file that already exists and a database path with no database.
 */
export function backupDb(dbPath: string, file: string): string {
  const target = resolve(file);
  if (existsSync(target)) throw new Error(`${target} already exists: choose a new file`);
  if (!existsSync(dbPath)) throw new Error(`no database at ${dbPath} (GROVER_DB)`);
  mkdirSync(dirname(target), { recursive: true });
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 5000;');
    db.prepare('VACUUM INTO ?').run(target);
  } finally {
    db.close();
  }
  return target;
}

/**
 * Restores a backup copy to `dbPath`, the file the hub opens (GROVER_DB).
 * Refuses a missing, empty or corrupt copy, a copy from no or a newer schema, and a `dbPath` that already holds a
 * database or its WAL side files (SQLite would replay a leftover `-wal` into the restored copy): nothing is overwritten.
 * The copy goes to a temporary file next to `dbPath` and is renamed into place, so a failed copy leaves no database.
 */
export function restoreDb(copy: string, dbPath: string): string {
  const source = resolve(copy);
  const target = resolve(dbPath);
  if (!existsSync(source)) throw new Error(`no backup at ${source}`);
  if (statSync(source).size === 0) throw new Error(`${source} is empty: choose another copy`);
  if (!isGroverDb(source)) throw new Error(`${source} is not a valid Grover database: choose another copy`);
  if (existsSync(target)) throw new Error(`${target} already exists: restore into a new data folder`);
  for (const side of ['-wal', '-shm']) {
    if (existsSync(target + side)) throw new Error(`${target + side} is left from the old database: move it aside`);
  }
  mkdirSync(dirname(target), { recursive: true });
  const partial = `${target}.restoring`;
  try {
    copyFileSync(source, partial, constants.COPYFILE_EXCL);
    if (existsSync(target)) throw new Error(`${target} already exists: restore into a new data folder`);
    renameSync(partial, target);
  } finally {
    rmSync(partial, { force: true });
  }
  return target;
}

function isGroverDb(file: string): boolean {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    const check = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    const row = db.prepare('SELECT version FROM schema_version').get() as { version: number } | undefined;
    return check.integrity_check === 'ok' && !!row && row.version >= 1 && row.version <= MIGRATIONS.length;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}
