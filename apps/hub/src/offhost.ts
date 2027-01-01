import {
  constants,
  createCipheriv,
  createDecipheriv,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  type KeyLike,
} from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The off-host copy of the daily backup (F-026-T04, docs/decisions/off-host-backup.md). The Mac pulls the newest copy
 * from the Pi over the tailnet; the Pi encrypts it first with the owner's public key, so the home backup drive only
 * ever holds ciphertext and the private key stays in the owner's password manager. After saving it, the Mac records the
 * copy as sent in `offhost-sent.json` in the backup folder; the hub raises `backup-offhost` when none has left for 36
 * hours.
 */

/** A daily copy's file name, as `BackupSchedule` writes it. */
export const COPY_NAME = /^hub-\d{4}-\d{2}-\d{2}\.sqlite$/;
/** Records the last copy that left the Pi: `{ name, at }`. */
export const SENT_FILE = 'offhost-sent.json';
/** How long without an off-host copy before the hub raises `backup-offhost`. */
export const OFFHOST_GRACE_MS = 36 * 60 * 60_000;

const MAGIC = Buffer.from('GRVENC1');

/**
 * Hybrid encryption: a fresh AES-256-GCM key per copy, wrapped with the RSA public key (OAEP, SHA-256).
 * Layout: magic, wrapped-key length (uint16 BE), wrapped key, IV (12 bytes), tag (16 bytes), ciphertext.
 */
export function encryptCopy(data: Buffer, publicKey: KeyLike): Buffer {
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  const wrapped = publicEncrypt({ key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(wrapped.length);
  return Buffer.concat([MAGIC, length, wrapped, iv, cipher.getAuthTag(), body]);
}

/** The copy back from `encryptCopy`; throws on a wrong key, a damaged file or one that is not an encrypted copy. */
export function decryptCopy(data: Buffer, privateKey: KeyLike): Buffer {
  if (data.length < MAGIC.length + 2 || !data.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error('not an encrypted Grover backup copy');
  let at = MAGIC.length;
  const length = data.readUInt16BE(at);
  at += 2;
  const wrapped = data.subarray(at, (at += length));
  const iv = data.subarray(at, (at += 12));
  const tag = data.subarray(at, (at += 16));
  const key = privateDecrypt(
    { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    wrapped,
  );
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(at)), decipher.final()]);
}

/** The newest daily copy's name in `dir`, or null when there is none. */
export function newestCopy(dir: string): string | null {
  if (!existsSync(dir)) return null;
  return (
    readdirSync(dir)
      .filter((f) => COPY_NAME.test(f))
      .sort()
      .at(-1) ?? null
  );
}

/** A copy of `dir` by name, checked against the daily name so a caller cannot reach another file. */
export function readCopy(dir: string, name: string): Buffer {
  if (!COPY_NAME.test(name)) throw new Error(`not a daily backup copy: ${name}`);
  return readFileSync(join(dir, name));
}

/** Records that `name` left the Pi at `at` (written through a temporary file, so a reader never sees half of it). */
export function markSent(dir: string, name: string, at: number): void {
  if (!COPY_NAME.test(name)) throw new Error(`not a daily backup copy: ${name}`);
  const file = join(dir, SENT_FILE);
  writeFileSync(`${file}.tmp`, JSON.stringify({ name, at }) + '\n');
  renameSync(`${file}.tmp`, file);
}

/** The last copy that left the Pi, or null when none ever did (off-host copying is not set up). */
export function lastSent(dir: string): { name: string; at: number } | null {
  const file = join(dir, SENT_FILE);
  if (!existsSync(file)) return null;
  const v = JSON.parse(readFileSync(file, 'utf8')) as { name?: unknown; at?: unknown };
  return typeof v.name === 'string' && typeof v.at === 'number' ? { name: v.name, at: v.at } : null;
}
