# Grover

A local-first controller for a home hydroponic grow: it runs a tent's lights and fan on schedule, watches the supply tanks, and feeds each pot: it mixes a batch of water, nutrients and pH down for the pot's grow phase and its EC and pH, then pumps it into the pot, learning from each feed. It raises alerts when a tank runs low or a feed cannot run. Everything runs at home on a Raspberry Pi; you reach it from anywhere over Tailscale. [NERV](https://github.com/voidbrain/nerv) can drive it through MCP.

- **Hub** (`apps/hub`): API, live updates, SQLite history, feed planning, alerts, MQTT broker, MCP. Serves the client.
- **Agent** (`apps/agent`): one per Pi; drives the hardware and keeps it safe, also when the hub is down.
- **Client** (`apps/client`): Angular dashboard.

How it works: [docs/DESIGN.md](docs/DESIGN.md). The previous version (PHP server, Angular 18 client, Node device) is at the `legacy-v1` tag.

## Run it

Node 24 (`nvm use`).

```bash
npm install
npm run dev        # hub + one agent on a simulated rig (tent, 6 supply tanks, mixing tank, 4 pots); http://127.0.0.1:8080
npm run client     # optional: Angular dev server on :4200 with live reload, proxying to the dev hub
npm test           # backend suites, including hub + agent end to end over MQTT
npm run test:client
npm run build      # client build the hub serves
npm run e2e        # browser tests: builds the client, starts the dev stack on a free port with a fresh data folder
```

`npm run dev` keeps its state in `data/dev/` (`GROVER_DEV_DIR` for another folder); delete it to start over. `npm run e2e` needs Playwright's Chromium once: `npx playwright install chromium`. CI runs it on every PR (the `e2e` job, Chromium only, browser cached).

## Deploying on a Raspberry Pi

One Pi runs the hub and the agent as two services (so the agent's safety does not depend on the hub).

1. Raspberry Pi OS (Bookworm or later), Node 24, Tailscale (`tailscale up`). Enable 1-Wire and I²C with `raspi-config` if you use them.
2. Clone, `npm ci`, `npm run build`. On the Pi, `npm install i2c-bus` builds the I²C driver.
3. Copy [`deploy/grover-hub.service`](deploy/grover-hub.service) and [`deploy/grover-agent.service`](deploy/grover-agent.service) to `/etc/systemd/system/`, adjust the paths and user, then `sudo systemctl enable --now grover-hub`.
4. Make the tokens (B-031; every `/api` and `/mcp` call needs one), with the hub's environment: `set -a && . /etc/grover/hub.env && set +a && npm run hub -- token phone && npm run hub -- token nerv --read-only`. Each is shown once; running the command again for a name replaces that token. A lost phone: run it again for that name, and the old token stops working (pair the other devices again). Open the printed link once on each phone or computer (it names the first `GROVER_ALLOWED_HOSTS` entry, step 8; without one, or in an installed app, paste the token where the dashboard asks); NERV sends its token as `Authorization: Bearer <token>`.
5. Register the agent: on the Setup page, "Register" `pi-1` (or `curl -X POST -H "Authorization: Bearer <token>" -H 'content-type: application/json' -d '{}' localhost:8080/api/agents/pi-1/token`); the token is shown once. Put `GROVER_AGENT_ID=pi-1`, `GROVER_AGENT_TOKEN=…` and `GROVER_DRIVERS=hardware` in `/etc/grover/agent.env`, then `sudo systemctl enable --now grover-agent`.
6. Optional, once: bring over the old Grover's plants and strains: `git show legacy-v1:Documentation/MYSQL-DB/Sql_backup_2024_07_25.sql > /tmp/old.sql && npm run hub -- import-legacy /tmp/old.sql` (with the hub's `GROVER_DB`). Then assign pots in Setup → Plants and strains.
7. Open the client's **Setup** page: add the room, its probes, pumps and switches with their wiring, and schedules. (The same is possible through the API, `PUT /api/<rooms|probes|actuators|schedules>/<id>` with the bodies in `packages/contracts/src/domain.ts`; `apps/hub/src/seed.ts` is a full example.)
8. Publish the hub on your tailnet: `sudo tailscale serve --bg 8080`, and put `GROVER_ALLOWED_HOSTS=<pi-name>.<tailnet>.ts.net` in `/etc/grover/hub.env` (the hub refuses host names it does not know). Open `https://<pi-name>.<tailnet>.ts.net` from any device on the tailnet (paired in step 4). NERV connects to `https://<pi-name>.<tailnet>.ts.net/mcp` with its token. To get the hub's notices with the app closed, open Setup → Notifications on each phone (in the installed app on an iPhone) and turn them on; the hub's address is their Web Push subject (`GROVER_PUSH_SUBJECT` sets another, an https URL or a mailto).

**Backups.** `npm run hub -- backup <file>` (with the hub's `GROVER_DB`, also while the hub runs) writes a consistent copy of the database with SQLite `VACUUM INTO`; it refuses a file that already exists. The hub also backs itself up: every day from 03:00 (hub time zone) it writes `hub-<date>.sqlite` into `GROVER_BACKUP_DIR` (default: a `backups` folder next to `GROVER_DB`) and keeps the newest `GROVER_BACKUP_KEEP` copies (default 7), deleting older ones. A hub that was down at 03:00 backs up at its next start. A failed backup is logged and raises the hub alert `backup` (no room; NERV reads it over MCP), which clears when a later backup works; the hub retries every minute. Point `GROVER_BACKUP_DIR` off the Pi's SD card (a USB drive or a mounted share): a copy next to the database dies with it. Readings older than 30 days are kept hourly ([design](docs/DESIGN.md#data-retention)).

**Restoring a copy.** Stop the hub, move the damaged database and its `-wal` and `-shm` side files aside (the restore refuses to overwrite them; SQLite would replay a leftover `-wal` into the copy), restore the newest copy as the `grover` user from the checkout and start the hub. The paths are those of `deploy/grover-hub.service`; adjust them to your `GROVER_DB` and `GROVER_BACKUP_DIR`:

```bash
sudo systemctl stop grover-hub
sudo mkdir /var/lib/grover/damaged && sudo sh -c 'mv /var/lib/grover/hub.sqlite* /var/lib/grover/damaged/'
cd /opt/grover && sudo -u grover env GROVER_DB=/var/lib/grover/hub.sqlite npm run hub -- restore "$(ls -1 /var/lib/grover/backups/hub-*.sqlite | tail -n 1)"
sudo systemctl start grover-hub
```

Expected: `restored /var/lib/grover/backups/hub-<date>.sqlite to /var/lib/grover/hub.sqlite`, and the hub starts with the rooms and readings of that day. The restore refuses a copy that is missing, empty, corrupt or from another schema version, and says which; pick the next older copy then. The copies hold the database only, not the hub's Web Push keys (`vapid.json` next to `GROVER_DB`): restore onto the same data folder and they stay; on a new folder or a new Pi, copy `vapid.json` across too, or the hub makes new keys and each phone must turn notifications on again in Setup → Notifications (it then replaces its old subscription). A test (`apps/hub/test/restore-drill.test.ts`) runs the scheduled backup, restores the newest copy into a fresh folder and starts a hub on it.

**Off-host copy** ([decision](docs/decisions/off-host-backup.md)). The Mac pulls the Pi's newest daily copy over SSH onto the home backup drive; the Pi encrypts it first with your public key, so the drive only holds ciphertext. The private key stays in your password manager. Make the key pair once on the Mac and put the public half on the Pi (for example `/etc/grover/backup-public.pem`, readable by `grover`):

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out grover-backup-private.pem
openssl pkey -in grover-backup-private.pem -pubout -out grover-backup-public.pem
```

Then, from the Mac's Grover checkout (`<pi>` is the Pi's SSH host on the tailnet, `<drive>` the folder where the Mac shows the home backup drive):

```bash
npm run hub -- backup-pull --pi <pi> --key /etc/grover/backup-public.pem \
  --hub "cd /opt/grover && sudo -u grover env GROVER_DB=/var/lib/grover/hub.sqlite GROVER_BACKUP_DIR=/var/lib/grover/backups npm run -s hub --" \
  --to "<drive>/NERV-backups/grover"
```

Expected: `saved …/NERV-backups/grover/hub-<date>.sqlite.enc`. It keeps the newest 7 there (`--keep`). Once a copy has left the Pi, the hub raises the alert `backup-offhost` when none has left for 36 hours; it clears after the next good pull. A failed pull leaves no part file and runs again next time. Running it on a schedule is F-026-T06 (not set up yet). To restore from it: `npm run hub -- backup-decrypt <copy.enc> hub-restored.sqlite --key grover-backup-private.pem`, then restore `hub-restored.sqlite` as above.

The hub listens on loopback only; `tailscale serve` is what makes it reachable, and only from your tailnet; every caller also shows a token (step 4). A second Pi runs only the agent, with `GROVER_HUB_MQTT=mqtt://<hub-pi>:1883` and the hub's `GROVER_MQTT_HOST` set to its Tailscale IP.

## Updating the hub on a Raspberry Pi

The hub serves a prebuilt client (`apps/client/dist`). Pulling new code without `npm run build` leaves the old screens served, and the update looks applied when it is not.

1. Back up the database: `GROVER_DB=/var/lib/grover/hub.sqlite npm run hub -- backup ~/grover-backups/hub-before-update-<date>.sqlite`.
2. Get the code: `git pull --ff-only`. If the Pi has no DNS, bundle it on another machine: `git bundle create grover.bundle <old>..origin/main`, copy the file to the Pi, then `git fetch grover.bundle refs/remotes/origin/main` and `git merge --ff-only <new>`.
3. `npm ci`, only if `package-lock.json` changed.
4. `npm run build` (about 35 s on a CM4).
5. `sudo systemctl restart grover-hub`.
6. Check: `systemctl is-active grover-hub` prints `active`; reload the app and force-refresh, because the app caches its files.

## Where things are

| Path | What |
|---|---|
| `packages/contracts` | Shared schemas, MQTT protocol, schedule rules, feed planner, dosing model |
| `apps/hub` | Hub service and its tests (`test/e2e.test.ts` runs hub + agent together) |
| `apps/agent` | Agent service, drivers, safety |
| `apps/client` | Angular client |
| `tools/dev.ts` | Local hub + simulated agent |
| `deploy/` | systemd units |
| `docs/` | Design, style guide, backlog, hardware notes from the original build |

## Working on it

Read [AGENTS.md](AGENTS.md) first (it applies to people too), then the [backlog](https://github.com/voidbrain/Grover/blob/backlog-views/docs/BACKLOG.md) (published view; `npm run work:build` writes it locally) and its [rules](docs/BACKLOG-RULES.md). UI work follows the [style guide](docs/STYLE-GUIDE.md).
