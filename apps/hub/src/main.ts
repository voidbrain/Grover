import { readFileSync, writeFileSync } from 'node:fs';
import { backupDb, restoreDb } from './backup.ts';
import { pullBackup, sshPi } from './backup-pull.ts';
import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { startHub } from './hub.ts';
import { importLegacy } from './legacy.ts';
import { decryptCopy, encryptCopy, markSent, newestCopy, readCopy } from './offhost.ts';
import { Store } from './store.ts';

// One-off: `npm run hub -- import-legacy <dump.sql>` adds the old Grover's breeders, strains and plants.
if (process.argv[2] === 'import-legacy') {
  const file = process.argv[3];
  if (!file) throw new Error('usage: npm run hub -- import-legacy <dump.sql>');
  const config = loadConfig();
  const store = new Store(openDb(config.dbPath));
  const r = importLegacy(store, readFileSync(file, 'utf8'));
  console.log(`imported into ${config.dbPath}: ${r.breeders} breeders, ${r.strains} strains, ${r.plants} plants`);
  for (const line of r.skipped) console.log(`  note: ${line}`);
  console.log('If the hub is running, reload the client to see them.');
  store.db.close();
  process.exit(0);
}

// `npm run hub -- backup <file>`: a consistent copy of the database, also while the hub runs.
if (process.argv[2] === 'backup') {
  const file = process.argv[3];
  if (!file) throw new Error('usage: npm run hub -- backup <file>');
  const config = loadConfig();
  console.log(`backed up ${config.dbPath} to ${backupDb(config.dbPath, file)}`);
  process.exit(0);
}

// `npm run hub -- token <name> [--read-only]` (B-031): a client's token for /api and /mcp, also while the hub runs.
// Shown once; running it again for the same name replaces it, and the old one stops working.
if (process.argv[2] === 'token') {
  const name = process.argv[3];
  const flags = process.argv.slice(4);
  if (!name || flags.some((f) => f !== '--read-only'))
    throw new Error('usage: npm run hub -- token <name> [--read-only]');
  const config = loadConfig();
  const store = new Store(openDb(config.dbPath));
  const scope = flags.includes('--read-only') ? 'read' : 'full';
  const token = store.issueApiToken(name, scope);
  store.db.close();
  const host = config.allowedHosts[0];
  console.log(`${name} (${scope === 'read' ? 'read-only' : 'full'}) token: ${token}`);
  console.log('Shown once. Running this again for the same name replaces it.');
  console.log(
    host
      ? `Dashboard: open this link once on each phone or computer (in the installed app, paste the token instead):\n  https://${host}/#token=${token}`
      : 'Dashboard: paste the token where the dashboard asks for it (set GROVER_ALLOWED_HOSTS for a link).',
  );
  console.log('Scripts and NERV: send it as the header  Authorization: Bearer <token>');
  process.exit(0);
}

// `npm run hub -- restore <copy>`: puts a backup copy at GROVER_DB, which must not exist yet.
if (process.argv[2] === 'restore') {
  const copy = process.argv[3];
  if (!copy) throw new Error('usage: npm run hub -- restore <copy>');
  const config = loadConfig();
  console.log(`restored ${copy} to ${restoreDb(copy, config.dbPath)}`);
  process.exit(0);
}

// Off-host copy (F-026-T04, docs/decisions/off-host-backup.md). On the Pi, with the hub's environment:
// `backup-newest` prints the newest daily copy's name; `backup-send <name> --key <public.pem>` writes it encrypted to
// stdout; `backup-sent <name>` records that it left. On the Mac: `backup-pull` runs those over SSH and saves the copy;
// `backup-decrypt` turns a saved copy back into a database for `restore`.
const flag = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
if (process.argv[2] === 'backup-newest') {
  console.log(newestCopy(loadConfig().backupDir) ?? '');
  process.exit(0);
}
if (process.argv[2] === 'backup-send') {
  const name = process.argv[3];
  const key = flag('--key');
  if (!name || !key) throw new Error('usage: npm run hub -- backup-send <name> --key <public.pem>');
  // Written to the descriptor at once: an exit right after an asynchronous write to a pipe could cut the copy short.
  writeFileSync(1, encryptCopy(readCopy(loadConfig().backupDir, name), readFileSync(key)));
  process.exit(0);
}
if (process.argv[2] === 'backup-sent') {
  const name = process.argv[3];
  if (!name) throw new Error('usage: npm run hub -- backup-sent <name>');
  markSent(loadConfig().backupDir, name, Date.now());
  process.exit(0);
}
if (process.argv[2] === 'backup-pull') {
  const [pi, hub, key, to] = [flag('--pi'), flag('--hub'), flag('--key'), flag('--to')];
  const keep = Number(flag('--keep') ?? 7);
  if (!pi || !hub || !key || !to || !Number.isInteger(keep) || keep < 1)
    throw new Error(
      "usage: npm run hub -- backup-pull --pi <ssh-host> --hub '<hub command on the Pi>' --key <public.pem on the Pi> --to <folder> [--keep 7]",
    );
  console.log(`saved ${await pullBackup(sshPi(pi, hub, key), to, keep)}`);
  process.exit(0);
}
if (process.argv[2] === 'backup-decrypt') {
  const [file, out, key] = [process.argv[3], process.argv[4], flag('--key')];
  if (!file || !out || !key)
    throw new Error('usage: npm run hub -- backup-decrypt <copy.enc> <out.sqlite> --key <private.pem>');
  writeFileSync(out, decryptCopy(readFileSync(file), readFileSync(key)), { flag: 'wx' });
  console.log(`decrypted ${file} to ${out}`);
  process.exit(0);
}

const hub = await startHub(loadConfig());
console.log(
  `grover hub: http://${hub.config.httpHost}:${hub.httpPort}  mqtt://${hub.config.mqttHost}:${hub.mqttPort}  db ${hub.config.dbPath}`,
);

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    void hub.close().then(() => process.exit(0));
  });
}
