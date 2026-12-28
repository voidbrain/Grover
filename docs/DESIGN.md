# Grover design

How Grover works today, checked against the code. Planned work lives in the [backlog](BACKLOG.md), not here. Numbers (phase ranges, doses, priors) live in the code and are linked, not copied.

## Parts

```
           tailnet (Tailscale: MagicDNS + HTTPS via `tailscale serve`)
 ┌──────────────┐   HTTP /api, WebSocket /api/live   ┌──────────────────────────────┐
 │ Client       │ ─────────────────────────────────▶ │ HUB  apps/hub                │
 │ Angular      │       served by the hub            │ SQLite: the source of truth  │
 └──────────────┘                                    │ Commands, feeds, alerts      │
 ┌──────────────┐   MCP /mcp (streamable HTTP)       │ embedded MQTT broker (aedes) │
 │ NERV         │ ─────────────────────────────────▶ │                              │
 └──────────────┘                                    └──────────────┬───────────────┘
                                                        MQTT 1883   │  agents connect out
                                                                    ▼
                                                     AGENT apps/agent (one per Pi)
                                                     drivers · safety · schedules · outbox
```

- **Contracts** (`packages/contracts`): every shape that crosses a boundary, as zod schemas, plus the pure logic both sides need (schedule rules, the feed planner, the dosing model). `@grover/contracts/kinds` is the zod-free subset the browser imports.
- **Hub** (`apps/hub`): one process. `Store` (SQLite through `node:sqlite`, migrations in `db.ts`), `AgentLink` (broker, auth, topic ACLs, configs, request/ack commands), `Commands` (single hardware actions), `Feeder` (plans and starts feeds, learns from them, auto-feed), `Alerts`, `http.ts` (API, live socket, MCP, static client).
- **Agent** (`apps/agent`): one per Raspberry Pi, one room each. `Actuators` (safety), `FeedRunner` (runs a feed step by step), drivers (`drivers/mock.ts` simulates the whole rig, `drivers/hardware.ts`), `Outbox` (durable event queue), `Agent` (config, schedule runner, commands).
- **Client** (`apps/client`): dashboard per tent (alerts, tent probes, tank levels, each pot with its readings against the phase range, last feed, feed preview and "Feed now", switches, manual pump runs, mode, stop), a probe history chart, and Setup: rooms, pots, probes, actuators, schedules, grow calendars, agent registration, and plants, strains and breeders. Each pot card names its plant (strain, origin, breeder, genetics, THC). It reads `/api/snapshot`, follows `/api/live` and writes through the same `PUT`/`DELETE` routes as any API client; forms are checked with the contracts schemas before sending, and the hub checks again.

Hub and agent are separate processes even on the same Pi, so the agent's safety does not depend on the hub staying up.

## Domain

Defined in [`domain.ts`](../packages/contracts/src/domain.ts) and [`kinds.ts`](../packages/contracts/src/kinds.ts).

The rig (confirmed by the owner, F-011):

```
 supply tanks (each with a level probe)          mixing tank (level probe)        pots (each: level probe,
 water · grow · micro · bloom · ripen · pH down ──supply pumps──▶  ▣  ──pot feed pump──▶ recirculation loop, pH/EC)
```

- **Room** (a tent): one agent; lights, fan and air temperature on schedules; a mode, `autoFeed`, a grow calendar with its day 1, and the mixing tank settings (`mixEmptyLevel`, `mixSettleSeconds`), the tap water's EC and pH, and `feedCooldownMinutes`.
- **Pot**: `liters` (when full, scales pH corrections), `feedLiters` (largest batch) and `litersPerCm` (to tell whether a batch fits). Its probes and pumps carry its id: a level probe, pH/EC (or the tent's shared pair), a feed pump (`pump_transfer`) and a recirculation pump (`water_loop`, on a 24 h window).
- **Probe**: air temperature, water temperature, water level, pH or EC, with a binding that tells the agent which driver to use. A level probe with a `tank` role measures a supply tank or the mixing tank. Any probe can have `alertBelow` / `alertAbove`.
- **Actuator**: a *switch* (light, fan, recirculation: holds a state) or a *pump* (bounded runs only): the six supply pumps into the mixing tank, and the pots' feed pumps. Pumps have `maxRunMs` (hard cap) and `mlPerSecond` (calibration, needed to dose by volume).
- **Nutrient colours** (F-017): a tent keeps a colour per supply tank (`tankColours`, only the ones that differ from the defaults in `kinds.ts`); the client shows it beside the tank, its pump and the plant page's dose bars.
- **Schedule**: a target (probe or actuator) and a rule: `window` (on between two times, may wrap midnight), `at` (listed times), `every` (every N minutes from midnight), `dark` (held off). A schedule may name its weekdays (`days`, 1 Monday … 7 Sunday, F-016; none: every day); a window past midnight belongs to the day it started on (a 24-hour window, `from` equal to `to`, counts by calendar day), and on other days a window holds off, `dark` is not held and nothing fires. A switch turned on by hand holds until its window's next edge; a day its window does not run starts with an edge, so a hand switch on such a day, or on the evening before one, holds until midnight. An edge that would switch off never cuts another enabled window of the same switch that wants it on (a weekday and a weekend window on one light). Times are local to the hub's time zone, which travels in the agent config. Light schedules made from the grow calendar run every day.
- **Calendar**: ordered phases, each with days, light hours, dose per 10 L and ranges for EC, pH, water temperature and level. The default calendar comes from the original Grover tables, with ripen alone in its own phase and a plain-water Flush phase at the end: [`DEFAULT_CALENDAR`](../packages/contracts/src/dosing.ts).
- **What grows** ([`plants.ts`](../packages/contracts/src/plants.ts)): *breeders*; *strains* with their breeder, parent strains (ancestry, one level each, followed recursively), sativa share (indica is the rest), THC/CBD, flowering days, autoflower and notes saying where the numbers come from; *plants* with strain, the breeder the seed came from, generation (0 from seed, 1 first cutting, 2 a cutting of a cutting…), the mother plant it was cut from, its pot (or none), medium, dates (start, trim, bloom, flush, harvest), yield and notes. A strain or breeder still in use, or a strain listed as another's parent, cannot be deleted (409); deleting a pot takes its plant out of the pot, deleting a mother leaves its cuttings without one. Saving a reference to something that does not exist, or an ancestry loop, is refused (400). `npm run hub -- import-legacy <dump.sql>` adds the old Grover's breeders, strains and plants once (old pots do not map; strains take the breeder their plants share; a record with the same name is the same record; names whose ids collide get -2, -3… and are listed; dumps without column lists or cut short are refused).
- **Plant cycle** (F-013, [`plant-cycle.ts`](../apps/hub/src/plant-cycle.ts)): every plant starts elsewhere (no pot; the nursery is not connected to the agent) and is placed in a free pot; a pot holds one growing plant. *Take cuttings* records N plants of the next generation (that plant as mother, same strain and breeder, no pot, started today), with a warning past generation 5; *Harvest* records the date and frees the pot (the plant keeps it as history); *Place in pot* puts a plant from elsewhere into a free pot. Pots can be staggered, so each pot is fed for its plant's own phase ([`phaseForPlant`](../packages/contracts/src/dosing.ts)): non-flowering phases from its start date, holding in the last one until its bloom date is recorded; flowering phases from the bloom date, then on into flushing; flushing from its flush date (holding in the last flowering phase when the calendar has no flushing one). A pot follows the tent's calendar when it has no growing plant, or its plant has no start date (or one in the future). Days count calendar dates in the hub's time zone (`GROVER_TZ`), so a day starts at local midnight. Note for existing grows: a plant that is already flowering needs its bloom date recorded, or it is fed as veg; and a pot with a started plant gets a phase (and can auto-feed) even when the tent's calendar has no start date.
- **Light** (F-007, [`lights.ts`](../apps/hub/src/lights.ts), [`lighting.ts`](../packages/contracts/src/lighting.ts)): a tent's light either keeps its own schedules or follows the grow calendar (`lightFrom`). Following the calendar, the hub replaces the light's window schedules in the agent's config with the followed phase's `lightHours` from `lightStart` (0 hours keeps it dark, held on every tick so a light switched on by hand goes off again; 24 keeps it on); the schedules the owner stored are kept for switching back. The tent has one light, so with staggered pots it follows `lightPlantId`, or the most advanced plant (furthest phase, then most days), or the tent calendar when no pot has a plant. The hub re-sends configs every 10 minutes and after each plant change, so the window moves on its own when a phase changes. With nothing to follow (no calendar, no started plant, past the last phase) the light's own schedules run, and the dashboard says so. *Switch to bloom* and *Start flush* record today's date on a plant.
- **Operating modes**: `normal` (everything runs), `silent` (probes and lights only), `off` (everything off, no readings).

## Protocol (hub ↔ agent)

[`mqtt.ts`](../packages/contracts/src/mqtt.ts). Agents authenticate with username = client id = agent id and a token the hub issued (`POST /api/agents/<id>/token`; only its hash is stored).

| Topic | Direction | What |
|---|---|---|
| `grover/agents/<id>/status` | agent → hub | retained; last will = offline. Mode, running actuators, hash of the config it runs. |
| `grover/agents/<id>/events` | agent → hub | readings, actuations, faults, feed progress; QoS 1, from the durable outbox. |
| `grover/agents/<id>/config` | hub → agent | retained; everything the agent needs to run alone. Republished on every connect, after every setup or plant change, and every 10 minutes: phases move with the days, so a light that follows the calendar changes on its own (`Lights` adjusts each config as it is built). Recovery needs no resend: the broker runs inside the hub, and an agent gets its config whenever it connects. An agent without a tent gets "no tent" (`noTent`; "An agent that loses its tent or its key" below). |
| `grover/agents/<id>/commands` | hub → agent | `read`, `run` (bounded), `switch`, `stop_all`, `feed` (a whole plan). QoS 0, so the broker keeps none for an agent that is gone and a command the hub timed out on never runs late (B-039); `stop_all` alone is QoS 1, so a Stop all still reaches an agent when it reconnects (owner, 2026-12-21). |
| `grover/agents/<id>/acks` | agent → hub | one per command; the hub waits up to `GROVER_COMMAND_TIMEOUT_MS`. |

Protocol version 7 (2 added feeds, 3 the `dark` rule, 4 probe calibration: the hub treats analog pH/EC probes of an agent reporting an older protocol as uncalibrated; 5 schedule weekdays, which an older agent would run every day; 6 the `l298n` binding; 7 the open timed switches in the config, F-032; hub and agent update together: an older agent refuses a newer config and keeps its previous one). The hub stores each event once (readings keyed by probe and time, actuations by actuator, time and state), so the agent can replay its outbox safely after an outage. It stores an event only when its probe, actuator or feed is in a room of the publishing agent; any other id, unknown ones too, is dropped and logged as a fault of that agent (B-036). One late event counts (B-042): an `off` of an actuator deleted, moved or taken from the agent (its tent given to another agent or to none) while it was on. The hub records each end of ownership itself (`past_ownership`) and which agent reported each stored actuation; it stores the `off` when it closes an `on` stored from that agent that is still the actuator's latest actuation, it arrives at most 10 minutes after that end (`LATE_EVENT_MS`), its own time is at most 5 seconds ahead of the hub's clock (`CLOCK_AHEAD_MS`: two clocks never agree exactly) and its run time not longer than since that `on`. The hub reads the stored actuations for the state a timed switch goes back to, so a wrong late `off` could leave the new owner's device off. The cost of the 5 seconds: an `on` the new owner reports with an earlier time than such an `off` stays hidden behind it until the new owner's next report. Any other late event is dropped and logged as late, with the time ownership ended: the agent's time alone could date a new event back. `configHash` lets the client show whether the agent runs the current settings.

## HTTP API

[`http.ts`](../apps/hub/src/http.ts); bodies and answers in [`api.ts`](../packages/contracts/src/api.ts), [`domain.ts`](../packages/contracts/src/domain.ts) and [`plants.ts`](../packages/contracts/src/plants.ts). Times are milliseconds since the epoch. POST and PUT take a JSON body (an empty `{}` where nothing is needed; anything but JSON is 415). Errors answer `{ error }` (with `issues` for an invalid body): 400 invalid body or reference, 404 unknown id, 409 refused or still in use, 503 agent offline, 504 no answer from the agent.

| Route | Query or body | Answers |
|---|---|---|
| `GET /api/health` | | `{ ok, agents: [{ id, online }] }` |
| `GET /api/snapshot` | | everything the client shows: rooms (with phase and light), pots and their phases, probes, actuators, schedules, calendars, breeders, strains, plants, `AgentView[]`, latest readings, `Alert[]`, the last 7 days of `FeedView[]`, probe kinds, open timers (`SwitchTimerView[]`) |
| `GET /api/probes/<id>/readings` | `since`, `until` (default: the last 24 h) | `Reading[]`, oldest first, at most 5000: a longer range is cut into at most 5000 equal time buckets between its first and last reading, each keeping its newest reading, so it still spans the whole range and ends at the newest reading (the probe chart and `grover_readings` read it) |
| `GET /api/probes/<id>/stats` | `since`, `until` (default: the last 24 h) | `{ n, min, avg, max }` over every stored reading in the range, or `null` when there is none: the probe page's stats, exact where the readings above are downsampled (B-028) |
| `GET /api/actuations` | `since` (default: the last 24 h), `actuatorId` | `Actuation[]`, newest first, at most 500 |
| `GET /api/faults` | `since` (default: the last 7 days) | `{ agentId, at, subject, message }[]`, newest first, at most 200 |
| `GET /api/alerts` | | `Alert[]` ("Alert contract" below), each with its `text` code ("Hub texts in the owner's language") |
| `GET /api/feeds` | `since` (default: the last 7 days), `potId` | `FeedView[]`, newest first, at most 200 |
| `GET /api/pots/<id>/feed` | | the feed the hub would run now: plan or refusal, with the pot's EC and pH |
| `GET /api/plants/<id>/report` | `range`: `day`, `week`, `month` or `all` (default) | `PlantReport` |
| `POST /api/probes/<id>/read`, `/read-raw` | | `CommandResult`; a raw read is not stored |
| `POST /api/actuators/<id>/run` | `RunRequest` (`durationMs`) | `CommandResult` |
| `POST /api/actuators/<id>/switch` | `SwitchRequest` (`on`, optional `durationMinutes` 1–1440: a timed switch the hub reverts, "Timed switch" below; refused for a pump) | `CommandResult` |
| `DELETE /api/actuators/<id>/timer` | | `{ cancelled }`: closes the actuator's open timer without switching it; `false` when it has none |
| `POST /api/rooms/<id>/stop` | | `CommandResult`: Stop all on the room's agent and on every other one that could still drive the tent (B-043); 409 naming the agents it did not reach when there is more than one |
| `PUT /api/rooms/<id>/mode` | `ModeRequest` (`mode`) | the room |
| `POST /api/pots/<id>/feed` | | `FeedView` |
| `POST /api/plants/<id>/cuttings`, `/bloom`, `/flush`, `/harvest`, `/end`; `POST /api/pots/<id>/place` | `CuttingsRequest`, none, none, `HarvestRequest`, `EndPlantRequest`, `PlaceRequest` | the plant (cuttings: `{ plants, warning }`); configs are republished |
| `PUT`, `DELETE /api/<rooms, pots, probes, actuators, schedules, calendars, breeders, strains, plants>/<id>` | the entity (`domain.ts`, `plants.ts`) | the saved entity, or 204; configs are republished |
| `POST /api/agents/<id>/token`, `DELETE /api/agents/<id>` | | `{ agentId, token }` (shown once), or 204; the agent's connection is dropped. A connected agent is first told that it has no tent, and has up to `GROVER_COMMAND_TIMEOUT_MS` to confirm |
| `DELETE /api/agents/<id>/warning` | | 204: dismisses the warning that this agent may still be running a tent it lost, and lets the tent's new agent start; 404 when there is none |
| `GET /api/push/key` | | `PushKey`: `{ publicKey }`, the hub's VAPID key for `applicationServerKey`, `null` while push is off (F-008-T07) |
| `POST /api/push/subscriptions` | `PushSubscribeRequest` (`endpoint`, `keys`, `lang`, `words`) | 204; again for the same endpoint replaces its language and words; 400 for an endpoint off the known push services, 409 while push is off |
| `GET /api/live` (WebSocket) | | `LiveEvent` messages |

## Timed switch

F-028 (owner decision 2026-11-26, "yes to both"): "spegni il ventilatore per 2 ore" switches the fan off and the hub switches it back on two hours later, whether or not NERV is still online. The hub side is built (F-028-T02: `switch_timers`, migration 11; [`timers.ts`](../apps/hub/src/timers.ts); `Commands.switch` takes `durationMinutes`). F-028-T03 (closed 2026-12-16) added the MCP argument, the REST field (`durationMinutes` on `POST /api/actuators/<id>/switch`, and `DELETE /api/actuators/<id>/timer` to cancel) and the client: the room card shows the time left on a timed switch, with a button to cancel it.

- **One tool.** `grover_switch` gains an optional `durationMinutes` (an integer, 1 to 1440; owner 2026-12-05: "24 h, longer with confirmation") instead of a new tool, so a timed switch is still one hardware call behind NERV's approval. The reply names the revert time in the hub's local time ("off until 16:30"). Without `durationMinutes` the tool behaves as today. The client shows an open timer with its time left and can cancel it (F-028-T03); setting a timed switch from the dashboard is not built yet (B-040).
- **Pumps never take a duration.** A pump keeps its bounded run (`grover_run_pump`, clamped to `maxRunMs`); `grover_switch` with `durationMinutes` on a pump is refused with a reason. Only lights, fans, recirculation and other switches can be timed.
- **The hub owns the timer.** It is a row in the hub's SQLite (actuator, revert state, due time, source, created), written before the switch command is sent. A timer checker runs every minute and at hub start, so a revert that fell due while the hub was down runs at once after a restart. NERV holds nothing: it may be offline when the time comes.
- **What it reverts to** (owner 2026-12-05, "to what its schedule says"): what the actuator's schedule (or, for a light, the grow calendar) says at revert time, not the state before the timed switch; an actuator with no schedule goes back to the state it had before.
- **What cancels it** (default): a later manual switch of the same actuator (UI or MCP), Stop all, a room mode change, or a new timed switch of the same actuator (which replaces it). A cancelled timer is kept in the log with its reason.
- **Agent offline at revert time.** The revert goes through `Commands` like any switch; if the agent is offline (503), the hub retries every minute and raises an alert (`alerts/1`, kind `timed-switch-overdue`) after the first failure, cleared once the revert lands. It is never dropped silently.
- **Source `timer`.** A revert is an ordinary switch command with actuation source `timer`, logged like any actuation. An agent older than the hub refuses that source (hub and agent update together), so its revert would be retried and alerted like an offline agent.
- **A schedule edge inside the timed period (F-032).** Owner answer 2 below: the timer holds. Owner 2026-12-14, "2 yes": the agent learns of the timer. The config carries the room's open timers (`timers`: actuator, timed state and due time; protocol 7). Until a timer is due the agent holds the actuator in its timed state, also after a restart of the Pi, and no window or timed run of that actuator switches it; every other actuator runs as before. Dark wins over a timer, not over a direct command (owner 2026-12-14: "Dark wins (today): the light stays off but a command (not a timer) can still light up, activate etc."): the hub refuses a timed switch-on during dark, and the agent keeps a timed light off under dark; a light switched on by hand or by NERV (source `manual` or `mcp`) stays on that day until it is switched off, then dark holds again. The hub's revert still follows the schedule at its time. The config is republished when a timer opens and when one closes (revert, cancel, replacement, failure); Stop all and a mode change cancel the timer first.
- **Only what changed catches up.** A config that changes only schedules or timers (same mode, time zone and hardware) makes the agent catch up only the schedules that changed: opening or closing a timer touches no other actuator, and a switch made by hand holds until its next edge. A timer the hub closed is followed by the hub's revert or by the command that cancelled it, so the agent records that actuator's current edges without switching it. A mode, time zone or hardware change still re-applies every window, as before.
- **The command is the last word.** The hub publishes a config before the command that closes a timer (a later switch, Stop all). It hands configs and commands to the broker one at a time per agent (`AgentLink.send`): a retained publish takes an extra async step in aedes, and a command published right after it overtook it, so aedes dropped the agent ("no such packet"). The agent runs a command only after the config before it is applied; Stop all acts at once and again once that config is applied. The hub's revert (source `timer`) and Stop all end the hold on the agent at once, even if the agent's clock is still short of the due time. Ticks run one at a time, so a tick on an old config cannot resume after a newer one.
- **While the hub is down.** The agent keeps the last config, so the actuator stays in its timed state until the due time. Past it, with no hub to revert, the actuator catches up to its schedules on the agent's next tick (an actuator with no schedule stays as it is until the hub's revert). On a restart the hub republishes on connect, from the timers in its database, and runs any overdue revert at its first check.
- **An older agent.** An agent on protocol 6 refuses the new config (a fault) and keeps its previous one; the hub refuses a timed switch for an agent that reports a protocol older than 7, with "update it", so a timer never runs on an agent that cannot hold it. Hub and agent update together (owner step F-032-T02).
- **Safety.** The agent's limits are unchanged: the timer only sends ordinary switch commands, so `silent` and `off` modes and every agent-side check still apply; a revert refused by the mode is logged and the timer closes with that reason.

Owner answers (F-028-T05, 2026-12-05 in chat):

1. When the time is up, the switch follows what its schedule says at that moment (owner: "to what its schedule says").
2. A schedule start or end inside the timed period does not cancel the timer: the timer holds until its end (owner: "timer holds").
3. Longest duration: 24 hours; a longer timer needs the owner's explicit confirmation (owner: "24 h, longer with confirmation"). The tool takes up to 1440 minutes; a request above 24 hours is refused with a message, and NERV asks the owner to confirm before it sends a longer one in parts or as a schedule change. The cap stops a forgotten or misheard timer ("per 2 giorni") holding a switch for days.
4. A timed switch is possible from the dashboard and by asking NERV (owner: "both"; F-028-T03).

## Safety

Enforced on the agent ([`actuators.ts`](../apps/agent/src/actuators.ts)) whatever the hub sends, and checked again by the hub ([`commands.ts`](../apps/hub/src/commands.ts)) so refusals come back early with a reason:

- Pumps only run bounded: a run is clamped to `maxRunMs`, which every pump must have (above 0; the schema and the agent both refuse a pump without one); a pump cannot be switched on.
- One pump at a time (shared supply; a dose must not mix mid-measurement). Runs queue, but a pump that is already waiting or running cannot be queued again (B-005).
- A watchdog on every tick forces off any pump past its cap, even if its timer was lost.
- A switch-on that fails is switched off again at once; if that fails too, the actuator is treated like one that failed to switch off (reported on, stuck: no other pump runs, the watchdog retries off), since the failed write may have reached the relay (B-007).
- Config change, `stop_all`, `off` mode, SIGINT/SIGTERM and uncaught errors turn everything off and drop every queued run, including one whose relay is still switching on: nothing starts after a stop. Drivers start with outputs off; MCP23017 pins stay inputs until claimed and are set to their off level (high for active-low relays) before they become outputs and again at shutdown; an L298N pump's IN1, IN2 and EN are all claimed low, and IN2 is never driven high.
- Everything off switches all outputs off at once, so one that hangs does not keep the others on (B-043). Writes to one MCP23017 go one after the other: each sends the whole bank, and two at once could switch a pump back on.
- A relay that fails to switch off stays reported on, the watchdog retries it on every tick, and no pump runs until it is off.
- A feed that aborts stops the pumps only: lights, fans and recirculation keep their schedule. Scheduled pump runs wait while a feed runs. A window switch that fails is retried on the next tick.
- No pump runs by hand while a feed runs (hub and agent both refuse).
- `silent` keeps only lights; `off` refuses everything.
- Window schedules act on edges only, so a manual switch holds until the next window boundary.
- A feed runs one at a time per agent; every check failure, failed reading, Stop all, mode change away from normal or hardware settings change aborts it with everything off and the reason reported.

## Who can reach the hub

Installable (F-019): the client has a web app manifest and a service worker (`apps/client/public/sw.js`, registered in production builds only). The worker keeps the app's own files (the page, the scripts and styles it names, icons) so the installed app opens without the hub and shows the last snapshot the client cached; it never answers `/api` or `/mcp`, so data and commands always go to the hub. It serves the kept page when the hub cannot be reached or a proxy answers 5xx, never keeps a page as a script, and drops the old build's files when the page names new ones; the hub answers a missing file with 404, not the page. Install needs HTTPS, which `tailscale serve` gives. Notifications are NERV's (F-008), not the browser's.

The hub listens on loopback; `tailscale serve` publishes it to the tailnet. On top of that it refuses requests whose Host is not loopback or in `GROVER_ALLOWED_HOSTS` (DNS rebinding), whose browser Origin is foreign (cross-site requests and WebSockets), and POST/PUT without a JSON body (cross-site forms). MQTT needs a per-agent token and confines each agent to its own topics.

Every `/api` and `/mcp` call shows a client token (B-031); the client build itself needs none. `npm run hub -- token <name> [--read-only]` makes one (32 random bytes; only its SHA-256 is stored, in `api_tokens`; running it again for the same name replaces it). NERV and scripts send `Authorization: Bearer <token>`. A browser pairs once: the command prints a link `https://<host>/#token=<token>`, and the client sends that token to `POST /api/session`, drops it from the address bar, and from then on the hub's `grover_token` cookie (HttpOnly, SameSite=Strict, Secure over the tailnet, 400 days) carries it, also on the live WebSocket; each visit renews it (`GET /api/session`), so a paired device stays paired. The installed app keeps its own cookies, so it is paired by pasting the token where the dashboard asks for it. No token or an unknown one is 401 (`reason`: `missing` or `wrong`), and the dashboard says how to pair. A read-only token gets GET requests only (anything else is 403) and over MCP only the tools annotated read-only; the others are not listed and cannot be called. The route decides, not the raw URL, so an encoded path does not slip past.

## An agent that loses its tent or its key

B-043, decided by the owner on 2026-12-22. An agent runs its tent alone when the hub is away, so taking the tent from it takes more than silence.

- **Told, not left out.** A tent given to another agent or deleted, or an agent deleted: the hub sends the old agent `noTent`, at once or when it reconnects. The agent switches every output off, runs no schedule, deletes its saved config and confirms: a status with that config's hash **and nothing running**. A relay that will not switch off is not confirmed; the watchdog keeps retrying it. Nor is anything confirmed while an output is still switching on: that one goes off first. The same holds for an agent given another tent: its new settings count as confirmed only once nothing of the old tent is on.
- **Not forgotten.** Before the settings go, the agent saves the outputs it knows in `still-on.json` in its state folder, and afterwards only those that would not switch off. New settings (an output renamed, rewired or removed), "no tent" and a restart keep such an output reported on and retried until it is off, and no pump runs meanwhile. The file switches nothing on. A pin that new settings use again ends at their off level ("off" for the old wiring could switch it on), and the output on it is not switched on before the old one is off.
- **Not confirmed.** `released_tents` (migration 17, filled by triggers, so every way of losing a tent counts) keeps the agent until it confirms, gets the tent back, or the owner dismisses it. A dismissed loss stays on record without a warning, so that agent is still told when it returns. An agent that never connected is not kept: it drives nothing. While it is offline, or 10 s after the change if it is connected, the alert `agent:<id>` says it may still be running: power it down.
- **The new agent waits** while the old one is connected and has not confirmed: it gets `noTent` too, and commands and feeds for the tent are refused with the reason. Normally this takes under a second. An agent that got nothing but "no tent" and has confirmed it is not waited for, so undoing a handover gives the tent straight back; an agent told "no tent" again always answers again. There is no time limit: it ends when the old agent confirms or disconnects (the warning stays), or when the owner dismisses the warning. A new agent that already runs the tent is never stopped because the old one comes back. The hold is in the hub's memory. After a hub restart, with the old agent connected and unconfirmed, the new one is sent nothing until it says what it runs (what it said before the restart does not count): running the tent, it goes on; running nothing, or another tent it lost, it waits. A new agent that reconnects before the old one starts.
- **No loss on record.** An agent that connects with a good key and runs a tent, while the hub has no tent for it and no record that it lost one, points to an old backup. It is not switched off at once: `agent:<id>` says so, and after 10 minutes connected it is told "no tent". Giving it its tent ends this without a stop. An agent that says it runs nothing is told at once. A backup that still holds an older, unconfirmed loss of that agent counts as a record.
- **Key refused.** The agent asks again every 5 s. Refused for 10 minutes, it switches everything off, forgets its config and keeps asking. Only the hub's clear refusal counts (`REFUSED_CODE`, CONNACK code 2), and only the time between two refusals with no other attempt between them: silence, an error or any other answer stops the count, one accepted connection or a restart of the agent sets it back to zero. After a new key is issued, the owner has those 10 minutes to install it.
- **Deleted on purpose, or lost by the hub** (owner, 2026-12-22: "keep running, with an alert"). The hub remembers deletions (`deleted_agents`, filled by a trigger; registering the agent again removes it). It refuses in clear terms only a key that does not match an agent it has, or an agent it remembers deleting. To an id it has no trace of it answers code 4, "I do not know you", and that agent runs on for as long as it lasts, also after others were registered again. A hub that knows **no agent at all** never refuses in clear terms, whatever it remembers: an empty database or a missing disk is a broken hub. A database that fails answers code 3.
- **Rebuilding an empty hub by hand**: set up the tent with its outputs and schedules first, and give it its agent last. An agent whose tent has no outputs yet is sent settings without outputs, as after any change: it switches everything off and its saved settings are replaced (code read).
- **The cost of that** (accepted by the owner). When the last agent is deleted while it is not connected, it keeps running until it is powered down; Setup says so before the deletion. A connected one is switched off first. An agent deleted before migration 17 is not remembered and runs on too, with the alert.
- **The hub says so**, under `agent:<id>`: at once for a clear refusal (a new key, or power it down) and on a hub that knows no agents (why nothing was switched off); for an unknown id on a hub that knows others, when it is still asking after 30 s. At most 10 unknown ids are watched. It clears on a good connection or about 2 minutes after the last refusal; on a hub without agents it stays, since an older agent asks only once.
- **Stop all** goes to the tent's agent, to every agent in `released_tents` for that tent, and to every connected agent without a tent that has not confirmed.
- **Mixed versions** (no protocol change). An older agent drops the unknown `noTent` field and applies what is left, a config that is off and empty: everything off, and the hub accepts its hash too. An older agent whose key is refused asks once and runs on, as before. A newer agent with an older hub gets no `noTent` and runs on, as before; the older hub answers 4 to everyone, which never counts, so an empty older hub switches nothing off either.

## Offline behaviour

- **Agent without hub**: keeps its cached config (`<state>/config.json`), runs schedules and windows, queues events in `<state>/outbox.sqlite` (capped at 200 000 events) and sends them when the hub is back. No feeds: they are planned by the hub.
- **Client without hub**: shows the last snapshot (browser storage) with an "Offline" badge; actions are disabled. Setup is not editable offline.
- **Hub without agent**: commands answer 503 (agent offline); the dashboard shows when the agent was last seen. A feed stays open while the agent is offline or the hub restarts (the agent may still be running it); it is closed when a status from the agent, newer than its answer to the feed and with an empty outbox, says it is not running it.

## Data retention

- **Readings** of the last 30 days stay as they came (every 5 minutes or so). Older ones are downsampled to one per probe per clock hour (UTC), the hour's first reading with its own value ([`retention.ts`](../apps/hub/src/retention.ts), `Store.downsampleReadings`): the hub runs it when it starts and every hour. History charts and plant reports read the same table, so a range older than 30 days has hourly points. A reading the agent replays from its outbox after that is stored again and removed on the next run. Actuations, faults, doses and feeds are kept in full.

## Setup rules

- Deleting a probe or actuator deletes the schedules that target it; deleting a room deletes its pots, probes, actuators and their schedules (readings and actuations stay in history). A calendar a room uses cannot be deleted (409). An agent runs one room at most (409).
- Issuing a token for an existing agent replaces it and drops the agent's MQTT connection; removing an agent revokes its token and leaves its room without one.

## Feeds

[`feeding.ts`](../packages/contracts/src/feeding.ts) (planner), [`feeder.ts`](../apps/hub/src/feeder.ts) (hub), [`feed.ts`](../apps/agent/src/feed.ts) (agent).

- **Phase**: the pot's own (its plant's), see Domain, "Plant cycle".
- **Plan** (hub, pure). With V0 the pot's volume now (level × litres per cm) and V1 = V0 + water:
  - *Water*: top the pot up to the phase's maximum level, more when its EC is above range and needs diluting; never more than the pot can take or one batch (`feedLiters`). Without a level reading, only a small carrier batch.
  - *Nutrients*: enough to take the pot's EC, after the tap water dilutes it, to the middle of the EC range (`ecPerMlL`), split in the phase's grow:micro:bloom:ripen ratio; none while flushing; at most twice the phase's full-strength dose for V1. Without a fresh EC, the phase dose for the water added.
  - *pH down*: worked out last, on the pH expected after dilution and after the nutrients raise it (`phRisePerMlL`), down to the middle of the pH range (`phDownPerMlL`); none when that is already at or below it; at most 0.5 mL per litre in one feed (the next feed finishes the job).
  - *Mixing order*: water in portions between the additives (water, grow, water, micro, …, pH down, water), at least 0.1 L with each, so concentrates never meet undiluted. Runs longer than a pump's cap are split.
  - The tent's tap water EC and pH (`waterEc`, `waterPh`) enter every dilution. "Feed now" first takes new readings of the pot's level, EC and pH when they are older than 10 minutes. Refused with a reason when the pot is full, cannot take enough water to carry the additives, has no readings at all, or a pump is missing or uncalibrated.
- **Run** (agent): check every level in the plan (supply tanks above their `alertBelow`, mixing tank at or below `mixEmptyLevel`, pot below its maximum); pump each supply into the mixing tank, re-checking that tank first; settle; run the pot's feed pump in slices of up to 5 s until the mixing tank is empty, the pot is full or the time allowed (1.5 × the expected time with a mixing-tank probe) is used. A pot filled before the mix is gone leaves the rest in the mixing tank, so the next feed is refused until it is emptied.
- **Triggers**: "Feed now" (client), `grover_feed_pot` (NERV), or auto-feed (tent setting, off by default): after a reading, a pot whose level is below the phase minimum, EC below or pH above range, and that was not fed (or tried) within `feedCooldownMinutes`. One feed per tent at a time; only in normal mode with the agent online.
- **Learning**: each finished feed records the pot's volume, EC and pH before it, what went in, what the model expected, and the first readings at least 10 minutes after. The per-tent model (`dosing.ts`) takes out the dilution and fits EC per mL of nutrient, the nutrients' pH rise and pH down's drop per mL per litre, by least squares shrunk towards priors (`DOSE_PRIORS`).
- Supply pumps run by hand also fill the mixing tank.

## Alerts

[`alerts.ts`](../apps/hub/src/alerts.ts). Raised once and kept until the condition clears; listed on the dashboard, at `GET /api/alerts` and through `grover_alerts` (NERV delivers them).

- A reading below a probe's `alertBelow` or above its `alertAbove` (a low supply tank says "refill it"). Once raised, a threshold alert holds until the reading moves back past the threshold by at least the probe kind's hysteresis margin ([`ALERT_HYSTERESIS`](../packages/contracts/src/domain.ts), [`alertMargin`](../packages/contracts/src/domain.ts): clamped to half the band when both thresholds are set), so a reading sitting at the threshold does not flap; while held inside the margin, its message states the current reading, the threshold and the clear point.
- A feed that stopped partway, or an automatic feed that was refused (a refused manual feed answers with its reason instead).
- An agent offline, one that lost its tent and may still be running, one the hub refuses or does not know, or one that runs a tent the hub has no record of.

### Alert contract

What NERV reads from `grover_alerts` and classifies by (nerv:F-122, [grover-alert-delivery](https://github.com/voidbrain/nerv/blob/f71140b4/docs/decisions/grover-alert-delivery.md); the shared form is `alerts/1`, coordinator:F-018, "Alert contract" in its `docs/SOLUTION.md`). Pinned by `apps/hub/test/alert-contract.test.ts`. **A change to the shape, the key grammar, the level meanings or the lifecycle below names nerv:F-122 and coordinator:F-018 in its PR**, and updates the producer table in `SOLUTION.md` in the same coordination change.

**Shape.** `grover_alerts` answers a JSON array of the open alerts, newest `since` first (empty when none), exactly these fields ([`Alert`](../packages/contracts/src/api.ts)); an example answer, checked against the hub's real one by the contract test and read by NERV's tests, is [`docs/contracts/grover-alerts.json`](contracts/grover-alerts.json):

| Field | Meaning |
|---|---|
| `key` | Names the condition; stable while it lasts. Grammar below. |
| `roomId` | The tent it happens in. Always set: the tent an agent lost (it may be deleted by now), or `none` for an agent that has no tent. |
| `potId` | The pot, or `null` (agent alerts; a probe not tied to a pot). The MCP answer is compact and leaves a `null` out. |
| `level` | `warn` or `bad`. |
| `message` | Plain English text for the owner. Free text: never parse it. |
| `since` | Integer ms since the Unix epoch when this episode was raised; stored, so it survives a hub restart. |
| `context` | Probe alerts only: `{ probeKind }`, the probe's kind as `grover_overview` names it (`ph`, `ec`, `air_temperature`, `water_temperature`, `water_level`), for NERV's night class (F-008-T06). Absent on other alerts, and on a probe alert whose probe was deleted meanwhile (NERV then counts it as serious). |

**Key grammar.** Ids are the contracts `Id` (`[a-z0-9][a-z0-9_-]*`, at most 64 characters), so a key has no whitespace and is well under 200 characters.

| Key | Raised when | `level` |
|---|---|---|
| `probe:<probeId>:below` | a reading is below the probe's `alertBelow` | `warn` |
| `probe:<probeId>:above` | a reading is above the probe's `alertAbove` | `warn` |
| `feed:<potId>` | an automatic feed was refused (agent offline, tent not in normal mode, another feed running, a failed check, the agent refused it) | `warn` |
| `feed:<potId>` | a feed stopped partway; everything was switched off | `bad` |
| `agent:<agentId>` | an agent lost its tent and has not confirmed that everything is off; the hub refuses its key, does not know it or knows no agents; it runs a tent the hub has no record of; or a registered agent in a tent went offline. One alert, the first of these that holds (B-043) | `bad` |
| `timer:<actuatorId>` | a timed switch is due but the agent did not answer its revert; retried every minute, cleared when the revert lands or the timer closes (F-028) | `warn` |

**Levels.** `warn`: something needs attention but nothing is running unsafely (a value left its range, or an automatic feed did not start). `bad`: something stopped that the owner must look at (a feed stopped partway with everything switched off, an agent offline so the tent runs on its own schedules). `level` is Grover's severity, not NERV's night class: NERV decides serious or minor from the key shape and the probe kind (nerv:F-122), reading the kind from `context.probeKind` and from `grover_overview` only as its fallback. A new key shape or a changed level changes that classification, hence the rule above.

**Lifecycle.** An episode is `(key, since)`. Raise: the key appears with a new `since`. Refresh: the same key keeps its `since`; its `message` and `level` update (a refused feed followed by a stopped one under `feed:<potId>` rises from `warn` to `bad` in the same episode; a threshold alert's message tracks the latest reading while held). Clear: the row is deleted when the condition clears (a threshold alert only past its hysteresis margin; `feed:<potId>` when a feed for the pot finishes; `agent:<agentId>` when none of its reasons holds any more, or the owner dismissed the lost tent and no other holds). There is no history: a clear is the key's absence, and the same key raised later is a new episode with a new `since`. A refused manual feed raises nothing (its reason is the answer).

**Mapping onto `alerts/1`.** Today the tool answers the bare array above, which a consumer reads as the legacy form of `alerts/1` from producer `grover`: `roomId` becomes `scope`; `potId` becomes `subject` `{type: "pot", id}` when set, else `{type: "probe"}` or `{type: "agent"}` from the key; `roomId` and `potId` also go in `context`, beside the alert's own `probeKind`; `repeat` is never sent; `announceClear` is `true`. `key`, `since`, `level` and `message` are the same fields. Answering with the envelope (`contract`, `producer: "grover"`, `alerts`) is optional and not built; doing so is a change under the rule above.

### Hub texts in the owner's language

F-104-T06 (decided 2026-12-15, no owner question: the step leaves the choice to the agent). The hub keeps one language, English, for its `message` and refusal `error` (NERV, logs and scripts read them), and gives each owner-facing text a code with its values beside it: `text: { code, params }` ([`HUB_TEXT_CODES`](../packages/contracts/src/kinds.ts)). The client words a code in the chosen language (`hub.<code>` in `apps/client/src/app/i18n.ts`, `Language.hub`), writes numbers by language and names a `tank` value; a code it does not know, or none, shows the English text, so an older client still reads a newer hub. Chosen over telling the hub a language: the dashboard switches language without asking the hub again, and the stored alert stays one row for every reader.

- **Alerts:** every alert the hub raises has a code (stored in the `text` column, migration 14), in `GET /api/snapshot`, `GET /api/alerts` and the live `alert` events. `grover_alerts` and `grover_overview` leave it out: the alert contract above is unchanged.
- **Refusals:** a command `Refused` by the hub (409) answers `{ error, text }`. Not coded yet: a reason the agent gives (its own English text), feed refusal reasons (they stay inside the alert's `reason` value), zod issue lines and the calibration problem.
- **Probe kind names** never come from the hub's `PROBE_KINDS.title`: the client names each kind id with its `probeKind.<id>` message (F-104-T04, T05).

### When NERV stops reading

[`nerv-watch.ts`](../apps/hub/src/nerv-watch.ts) (F-008-T05; the producer fallback in coordinator `docs/SOLUTION.md`, "Heartbeat and producer fallback"). Every `grover_alerts` call is NERV's heartbeat: the hub stores its time (`nerv_reads`, so a restart keeps it); `GET /api/alerts` and `grover_overview` do not count. Until NERV has read once there is nothing to watch. After 30 minutes without a read:

- the client shows a banner ("NERV has not read Grover's alerts since <time>") until a read comes; the snapshot carries `nerv: {lastReadAt, silent}` and the live socket a `nerv` event when it changes;
- the hub gives one notice (`nerv_notices`) listing the open serious alerts: at once when one is serious, otherwise at 07:00 if the outage starts in quiet hours (22:00 to 07:00, the hub's time zone). Serious and minor follow the grover table in `SOLUTION.md` ("Night classes per producer", `seriousAtNight`): pH or EC out of range, a feed stopped partway and a timed switch not reverted are serious;
- a serious alert raised during the outage gets its own notice at once; a minor one none;
- when reads return, one notice, if the owner was told of the outage;
- alerts are never touched: NERV's next read finds whatever is still open.

The client shows each notice as a system notification while it runs (an open tab or the installed app), once the owner turns notifications on from the banner.

With the app closed, the notices come as Web Push ([`push.ts`](../apps/hub/src/push.ts), F-008-T07), through 🧊 Blocks' `@voidbrain/web-push` (VAPID, RFC 8291 encryption, the send; [decision](decisions/web-push-shared-code.md)). Setup → Notifications asks the browser's permission and subscribes the device; the subscription carries the language and the client's own notice templates (`NoticeWords`), so the hub words each push as the client words a notification (`noticeBody`, with NERV's last read in the hub's time zone) and holds no copy of the client's texts. Turning them on again after a language change sends the new words. The hub keeps subscriptions in `push_subscriptions` and sends every `nerv_notices` row to each, once; a subscription the push service has ended (404, 410) is deleted, a 429, a 5xx or a network error is retried twice two seconds apart, another failure (a 403) is logged and the banner remains; a failure never stops the next notice. Its VAPID keys are made on first start in the data folder (`vapid.json` next to `GROVER_DB`, owner-only), never in Git; new keys would end every subscription: the backups hold the database only, so a restore onto a new folder needs `vapid.json` copied across (README, "Restoring a copy"); otherwise turning notifications on again in Setup replaces a device's subscription made with the old key. The VAPID subject is `GROVER_PUSH_SUBJECT` (an https URL or a mailto), else `https://` and the first of `GROVER_ALLOWED_HOSTS`; with neither, or a `.local` one push services refuse, push is off and Setup says so. The hub posts only to the known push services (Google, Apple, Mozilla, Microsoft) on their default https port, since the endpoint comes from the subscriber. The push and the open app's notification share a tag, so a notice shows once. On an iPhone, Web Push needs the installed app (Home Screen).

## NERV

NERV drives Grover through the hub's MCP endpoint (`/mcp`, streamable HTTP, stateless) on the tailnet, with its own token (`npm run hub -- token nerv --read-only`: the read tools only; without `--read-only` every tool). Tools ([`mcp.ts`](../apps/hub/src/mcp.ts)):

| Tool | Changes hardware |
|---|---|
| `grover_overview`: rooms, agents, phase, pots, probes with latest readings, actuators, alerts | no |
| `grover_readings`, `grover_history`, `grover_alerts`, `grover_feeds`, `grover_feed_preview`, `grover_plants` (strain, ancestry, generation, mothers, pot), `grover_strains` (every strain with breeder, genetics, ancestry and its plants), `grover_plant_report` (a plant's phases, statistics, feeds and its pot's alerts) | no |
| `grover_take_cuttings`, `grover_harvest`, `grover_place_plant`, `grover_switch_to_bloom`, `grover_start_flush` | no (records only; bloom can move a calendar-driven light) |
| `grover_read_probe` | takes a reading |
| `grover_run_pump`, `grover_switch` (optional `durationMinutes` 1–1440 for a timed switch that reverts automatically), `grover_feed_pot`, `grover_set_mode` | yes |
| `grover_stop_all` | yes (always safe) |

Tools that change hardware say so in their description and are annotated `readOnlyHint: false`, so NERV's gate can ask its owner first. They go through `Commands` like the UI, with source `mcp` in the log. Grover makes no model calls of its own: reasoning in language (explaining a trend, deciding whether to feed) happens in NERV with NERV's models, over these tools.

NERV checks its models on these tools with the Gauntlet pack [`evals/gauntlet/grover-v1.json`](../evals/gauntlet/grover-v1.json) (F-027): tool choice and arguments, in Italian and English, against invented data. `npm run check:gauntlet` validates it in CI with the pinned `@voidbrain/gauntlet-protocol` (the artifact in `vendor/`, see `vendor/gauntlet-protocol.json`), and `apps/hub/test/gauntlet-pack.test.ts` fails when a case names a tool or argument `mcp.ts` does not register. Skipped, because no model choice is involved or no model sees them: alerts raised, held and cleared (deterministic, `apps/hub/test/alerts.test.ts`); feed planning, calibration, lights and schedules (deterministic, their own tests); client screens (UI).

## Hardware

Bindings ([`hardware.ts`](../apps/agent/src/drivers/hardware.ts)): `ds18b20` (1-Wire, kernel w1-therm), `ads1115` (analog pH/EC/level over I²C; returns volts), `gpio` (via `pinctrl`), `mcp23017` (I²C expander outputs), `l298n` (a pump through an L298N bridge on MCP23017 pins, F-018: forward only, all pins claimed low, on is IN2 low then IN1 high then EN high, off is EN, IN1 and IN2 low; pumps only), `mock`. `hcsr04` is refused (Node cannot time microseconds). None of these has run on a device yet (F-003).

**Calibration** ([`calibration.ts`](../packages/contracts/src/calibration.ts), F-004): a probe can carry calibration points (raw driver value → reference value, with the solution's temperature). Two or more points give the least-squares line; one point is a correction (EC scales through zero, anything else is an offset). Each kind has its compensations: pH 'ph' or none, EC always 'ec' (a line through zero for one point), others none. Refused: pH with fewer than two buffers (one point cannot fix the electrode slope), points whose raw values are closer than 0.05 or whose reference values are less than 1 pH or 0.1 mS/cm apart, a one-point EC through a zero reading. Compensation uses the latest value (at most 15 minutes old, between 0 and 50 °C) of a water temperature probe in the same pot or the tent's shared one: pH scales its distance from 7 with absolute temperature (Nernst), EC is referred to 25 °C at 2 %/°C; an EC point taken away from 25 °C is fitted to what the bottle's solution conducts at that temperature. Without a usable current temperature the solution is taken to be at the calibration temperature. Deleting or moving the temperature probe clears it from the calibrations it no longer fits. The hub stamps `calibratedAt` when the points change and drops the calibration when the probe's kind or wiring changes; feeds and alerts ignore readings older than `calibratedAt`, and every reading (event or read ack) names the `calibratedAt` the agent applied: the hub stores only readings made with the probe's current calibration. The maths is zod-free in `kinds.ts`, so the editor's preview runs the agent's code. The agent applies it, so stored readings are in units. Points are taken in the probe editor: *Read now* asks the agent for a raw read (`read` with `raw: true`, not stored), then the reference value is entered. An analog (ADS1115) pH or EC probe without calibration reads volts: feeds never use it, and the plan says so. Wiring notes and diagrams of the original build: [hardware/](hardware/).

## Configuration

Hub: `GROVER_DB`, `GROVER_HTTP_HOST` (default 127.0.0.1), `GROVER_ALLOWED_HOSTS` (host names besides loopback, e.g. the Pi's tailnet name), `GROVER_ALLOWED_ORIGINS`, `GROVER_HTTP_PORT` (8080), `GROVER_MQTT_HOST` (127.0.0.1), `GROVER_MQTT_PORT` (1883), `GROVER_CLIENT_DIR`, `GROVER_TZ`, `GROVER_COMMAND_TIMEOUT_MS` ([`config.ts`](../apps/hub/src/config.ts)). Agent: `GROVER_AGENT_ID`, `GROVER_AGENT_TOKEN`, `GROVER_HUB_MQTT`, `GROVER_AGENT_STATE`, `GROVER_DRIVERS` (`mock` or `hardware`) ([`config.ts`](../apps/agent/src/config.ts)).

## Tests

- `packages/contracts/test`: schedule rules and time zones, topics, config hash, model fitting, feed planning (batch, doses, EC/pH adjustments, ripen and flush, splitting at caps, refusals), feed reasons, phase lookup.
- `apps/agent/test`: actuator safety (cap, one pump at a time, stop releases the queue, reload drops queued runs, watchdog); feed runs on the simulated rig (full feed, low tank, mixing tank not empty, pot full, cancel, unknown pump).
- `apps/hub/test/e2e.test.ts`: a real hub and a real agent with mock drivers over MQTT: config delivery, reads, bounded runs, refusals, mode changes, topic and credential checks, setup pushes, a feed end to end, a low tank aborting a feed with alerts, auto-feed and its cooldown, one feed per tent, MCP listing and a tool call, outbox drain. `apps/hub/test/alerts.test.ts`: threshold alert raise, hold inside the hysteresis margin and clear. `apps/hub/test/alert-contract.test.ts`: the alert shape, key grammar, levels and `context.probeKind` NERV reads, and the real `grover_alerts` answer over MCP against `docs/contracts/grover-alerts.json`. `apps/hub/test/nerv-watch.test.ts`: the 30-minute limit, quiet hours, a serious alert during the outage, the return notice and a restart, on a fake clock. `apps/hub/test/setup.test.ts`: delete cascades and 409s, plants and strains through the API. `apps/hub/test/legacy.test.ts`: the old dump format and the import. `packages/contracts/test/plants.test.ts`: plant rules, labels, ancestry and lineage, phase per plant. `apps/hub/test/lights.test.ts`: the light window following a plant, bloom, staggered pots, picked plant, own schedules, dark phases. `packages/contracts/test/lighting.test.ts`: the choice and the window. `apps/hub/test/plant-cycle.test.ts`: cuttings, the generation warning, one plant per pot, harvest and placing, staggered pots fed for their own phase.
- `apps/client`: shell rendering and the formatting helpers.
- `e2e/` (Playwright, Chromium, `npm run e2e`; CI's `e2e` job on every PR and push to main): the built client against the dev stack (hub and agent pi-1 on simulated drivers): the dashboard, a pump run and a mode switch, the calendar editor's layout, the plant and probe charts, and an axe scan of every client route (`e2e/axe.spec.ts`, in light and dark, Italian and English; serious and critical findings fail, a coverage test fails on a route without a scan).
- Not covered: real drivers on a Pi, long outages and reboots on a device.
