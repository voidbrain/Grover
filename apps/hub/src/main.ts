import { readFileSync } from 'node:fs';
import { backupDb, restoreDb } from './backup.ts';
import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { startHub } from './hub.ts';
import { importLegacy } from './legacy.ts';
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
