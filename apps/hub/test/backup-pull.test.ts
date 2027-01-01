import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { backupDb } from '../src/backup.ts';
import { pullBackup, sshPi, type PiLink } from '../src/backup-pull.ts';
import { openDb } from '../src/db.ts';
import { decryptCopy, encryptCopy, lastSent, markSent, newestCopy, readCopy } from '../src/offhost.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-026-T04: the Mac pulls the Pi's newest copy, encrypted on the Pi, into a destination folder (the home backup
// drive in real use; a temporary folder here), records it as sent and keeps the newest N. Invented data, a throwaway key
// pair.

const root = mkdtempSync(join(tmpdir(), 'grover-backup-pull-'));
after(() => rmSync(root, { recursive: true, force: true }));
const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

/** A Pi folder with a database and two daily copies; returns its backup folder. */
function pi(name: string): { dir: string; dbPath: string } {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  const dbPath = join(folder, 'hub.sqlite');
  const store = new Store(openDb(dbPath));
  seedDemo(store, 'pi-1');
  store.db.close();
  const dir = join(folder, 'backups');
  mkdirSync(dir);
  backupDb(dbPath, join(dir, 'hub-2026-12-06.sqlite'));
  backupDb(dbPath, join(dir, 'hub-2026-12-07.sqlite'));
  return { dir, dbPath };
}

/** The Pi's commands called in-process, as `backup-newest`, `backup-send` and `backup-sent` do. */
function localPi(dir: string, overrides: Partial<PiLink> = {}): PiLink {
  return {
    newest: async () => newestCopy(dir),
    send: async (name) => encryptCopy(readCopy(dir, name), publicKey),
    sent: async (name) => markSent(dir, name, Date.now()),
    ...overrides,
  };
}

test('a pulled copy is the newest, encrypted, decrypts to the same bytes, and is recorded as sent', async () => {
  const { dir } = pi('ok');
  const to = join(root, 'ok-dest');
  const file = await pullBackup(localPi(dir), to, 7);
  assert.equal(file, join(to, 'hub-2026-12-07.sqlite.enc'));
  const saved = readFileSync(file);
  const original = readFileSync(join(dir, 'hub-2026-12-07.sqlite'));
  assert.ok(!saved.includes(original.subarray(0, 16)), 'the destination holds ciphertext only');
  assert.deepEqual(decryptCopy(saved, privateKey), original);
  assert.equal(lastSent(dir)?.name, 'hub-2026-12-07.sqlite');
  assert.throws(() => decryptCopy(saved, generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey));
});

test('the destination keeps the newest N copies', async () => {
  const { dir } = pi('keep');
  const to = join(root, 'keep-dest');
  mkdirSync(to);
  for (let d = 1; d <= 5; d++) writeFileSync(join(to, `hub-2026-12-0${d}.sqlite.enc`), 'old');
  writeFileSync(join(to, 'notes.txt'), 'not a copy');
  await pullBackup(localPi(dir), to, 3);
  assert.deepEqual(readdirSync(to).sort(), [
    'hub-2026-12-04.sqlite.enc',
    'hub-2026-12-05.sqlite.enc',
    'hub-2026-12-07.sqlite.enc',
    'notes.txt',
  ]);
});

test('a failed destination or a failed send leaves no part file and records nothing, so the next run retries', async () => {
  const { dir } = pi('fail');
  const locked = join(root, 'fail-locked');
  mkdirSync(locked);
  chmodSync(locked, 0o500);
  try {
    await assert.rejects(pullBackup(localPi(dir), locked, 7));
    assert.deepEqual(readdirSync(locked), []);
  } finally {
    chmodSync(locked, 0o700);
  }
  const to = join(root, 'fail-dest');
  await assert.rejects(
    pullBackup(localPi(dir, { send: () => Promise.reject(new Error('connection lost')) }), to, 7),
    /connection lost/,
  );
  await assert.rejects(pullBackup(localPi(dir, { send: async () => Buffer.alloc(0) }), to, 7), /empty copy/);
  assert.equal(existsSync(to) ? readdirSync(to).length : 0, 0);
  assert.equal(lastSent(dir), null, 'not recorded as sent');
  // The next run works.
  await pullBackup(localPi(dir), to, 7);
  assert.equal(lastSent(dir)?.name, 'hub-2026-12-07.sqlite');
});

test('over SSH: the Mac runs the hub CLI on the Pi, which encrypts the copy before it leaves', async () => {
  const { dir, dbPath } = pi('ssh');
  writeFileSync(join(root, 'ssh-public.pem'), publicKey);
  // A stand-in for ssh: runs the remote command here (`ssh <host> <command>`).
  const ssh = join(root, 'fake-ssh');
  writeFileSync(ssh, '#!/bin/sh\nshift\nexec /bin/sh -c "$1"\n');
  chmodSync(ssh, 0o755);
  const main = fileURLToPath(new URL('../src/main.ts', import.meta.url));
  const hub = `GROVER_DB='${dbPath}' GROVER_BACKUP_DIR='${dir}' '${process.execPath}' '${main}'`;
  const to = join(root, 'ssh-dest');
  const file = await pullBackup(sshPi('pi.example', hub, join(root, 'ssh-public.pem'), ssh), to, 7);
  assert.deepEqual(decryptCopy(readFileSync(file), privateKey), readFileSync(join(dir, 'hub-2026-12-07.sqlite')));
  assert.equal(lastSent(dir)?.name, 'hub-2026-12-07.sqlite');
  await assert.rejects(
    pullBackup(sshPi('pi.example', hub, join(root, 'missing.pem'), ssh), join(root, 'ssh-dest-2'), 7),
    /backup-send/,
  );
});
