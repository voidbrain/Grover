import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The Mac's side of the off-host copy (F-026-T04, docs/decisions/off-host-backup.md): asks the Pi for its newest
 * daily copy, already encrypted there, saves it as `<name>.enc` in the destination (`NERV-backups/grover/` on
 * the home backup drive), records it as sent on the Pi and keeps the newest `keep` copies. A failure leaves no part
 * file and records nothing, so the Pi's alert `backup-offhost` stays and the next run tries again.
 */
export interface PiLink {
  /** The newest daily copy's name, or null. */
  newest(): Promise<string | null>;
  /** That copy, encrypted with the owner's public key. */
  send(name: string): Promise<Buffer>;
  /** Records on the Pi that the copy left. */
  sent(name: string): Promise<void>;
}

const SAVED = /^hub-\d{4}-\d{2}-\d{2}\.sqlite\.enc$/;

export async function pullBackup(pi: PiLink, to: string, keep: number): Promise<string> {
  const name = await pi.newest();
  if (!name) throw new Error('the Pi has no backup copy yet');
  const file = join(to, `${name}.enc`);
  if (!existsSync(file)) {
    const data = await pi.send(name);
    if (data.length === 0) throw new Error(`the Pi sent an empty copy of ${name}`);
    mkdirSync(to, { recursive: true });
    try {
      writeFileSync(`${file}.tmp`, data);
      renameSync(`${file}.tmp`, file);
    } catch (err) {
      rmSync(`${file}.tmp`, { force: true });
      throw err;
    }
  }
  await pi.sent(name);
  const saved = readdirSync(to)
    .filter((f) => SAVED.test(f))
    .sort();
  for (const old of saved.slice(0, Math.max(0, saved.length - keep))) rmSync(join(to, old), { force: true });
  return file;
}

/**
 * Reaches the Pi over SSH (the tailnet): each call runs `<hub> <command>` there, where `hub` starts the hub's CLI with
 * its environment, e.g. `cd /opt/grover && set -a && . /etc/grover/hub.env && set +a && npm run -s hub --`.
 */
export function sshPi(host: string, hub: string, key: string, ssh = 'ssh'): PiLink {
  const run = (command: string): Promise<Buffer> =>
    new Promise((resolve, reject) => {
      const child = spawn(ssh, [host, `${hub} ${command}`], { stdio: ['ignore', 'pipe', 'pipe'] });
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      child.stdout.on('data', (b: Buffer) => out.push(b));
      child.stderr.on('data', (b: Buffer) => err.push(b));
      child.on('error', reject);
      child.on('close', (code) =>
        code === 0
          ? resolve(Buffer.concat(out))
          : reject(new Error(`${command} on ${host} failed (${code}): ${Buffer.concat(err).toString().trim()}`)),
      );
    });
  const quoted = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
  return {
    newest: async () => (await run('backup-newest')).toString().trim() || null,
    send: (name) => run(`backup-send ${quoted(name)} --key ${quoted(key)}`),
    sent: async (name) => void (await run(`backup-sent ${quoted(name)}`)),
  };
}
