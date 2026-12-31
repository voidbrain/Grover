# Grover style guide

How the product looks and talks, and how this repository's documents are written. Read it before changing UI (templates, component styles, global styles, user-facing text). The values live in code: the client takes its tokens from 🧱 bricks (`@voidbrain/bricks`, pinned in `apps/client/package.json`) and sets them in the Grover theme, [`apps/client/src/grover-theme.css`](../apps/client/src/grover-theme.css) (bricks semantic tokens on `:root` and `[data-bx-theme='grover']`, with a dark set under `prefers-color-scheme: dark`); `<body data-bx-theme="grover">` turns on the bricks foundations. The few steps bricks has no token for are Grover-only `--gr-` tokens in [`apps/client/src/styles.scss`](../apps/client/src/styles.scss). When this guide and the code disagree, the code is what ships: fix whichever is wrong and record the discrepancy in the backlog if it is not fixed in the same change.

Grover is a control panel for one person tending plants, opened on a phone in the grow tent or a laptop away from home. It is calm and readable at a glance: numbers first, state second, decoration never. Green carries "in range and running"; red is kept for out-of-range values and the emergency stop.

## Documentation ownership

This guide governs the application UI and repository writing; [Backlog rules](BACKLOG-RULES.md) govern tracking. Backlog status/priority emoji are documentation cues, not app icons. README describes capabilities; AGENTS directs implementation. User instructions take precedence.

## Content and voice

- **Voice:** short, direct, addressed to the user. No "we", no exclamation marks, no emoji in the UI.
- **Sentence case** for buttons, labels and hints ("Stop all", "Suggest a correction", "Apply this dose").
- **Say what happened, then what to do.** "Agent pi-1 offline, last seen 4 min ago." "Hub unreachable: showing the last known data." Refusals from the hub are shown as the hub words them ("room grow-1 is silent: pumps only run in normal mode").
- Units and numbers: the unit after the value, small (`6.42 pH`, `1.5 mS/cm`, `21.3 °C`, `60 cm`, `5 mL`, `2 s`); at most two decimals; ranges with an en dash (`1.3–1.8`); times 24-hour (`18:00`); relative times as "2 min ago".

### Languages and the Italian voice

- Italian is the default; English is the second language. A header control (bricks `bx-language-switch`, EN / IT) switches and the choice is remembered in the browser (`grover.lang`). Every client string lives in `apps/client/src/app/i18n.ts`, once per language, read through the `Language` service; a test fails on a key missing from either. Page titles too: a route's `title` is a message key that `PageTitle` words, again when the language changes. `tools/test/client-english.test.mjs` fails on a word written straight into a template (text or a label attribute such as `aria-label`, `placeholder` or a Bricks `…Label`) and on a route title that is not a key; only the product name, units and `<code>` stay as written.
- Italian uses the same voice as above: short, direct, informal-neutral without "tu" or "Lei" where a verb form can avoid them; imperative for actions ("Scegli un altro intervallo"); sentence case; no exclamation marks. Say what happened, then what to do.
- Keep the technical terms people already use ("pH", "EC", "Dashboard"); do not translate units, probe or API names.
- Numbers and times follow the language: Italian `1,5 mS/cm`, English `1.5 mS/cm` (`Language.num`); 24-hour times in both.
- 🧱 Bricks parts take their words through their label inputs (`tableLabel`, `legendLabel`, `emptyText`, headers); pass them from the messages, never rely on the English defaults.

## Visual foundations

### Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bx-surface` | `#f4f6f3` | `#0f1411` | Page background |
| `--bx-surface-raised` | `#ffffff` | `#161d18` | Room cards, chart |
| `--bx-surface-sunken` | `#f8faf7` | `#1b241e` | Probe tiles, inputs |
| `--bx-border` | `#d9e0d6` | `#2a352d` | Borders, chart grid |
| `--bx-text` | `#17201a` | `#e6ede7` | Body text |
| `--bx-text-muted` | `#56635a` | `#9aa89e` | Secondary text, units, stale state |
| `--bx-accent` | `#2f7d4f` | `#5cc285` | Primary buttons, selected mode, switch on, chart line |
| `--bx-on-accent` | `#ffffff` | `#0b1a10` | Text on accent |
| `--bx-focus` | `#2f7d4f` | `#5cc285` | Focus ring |
| `--bx-ok` | `#2f7d4f` | `#5cc285` | In range, agent online, target band |
| `--bx-warn` | `#a36100` | `#e3a44a` | Offline badges |
| `--bx-danger` | `#b3261e` | `#f2867d` | Out of range, errors, "Stop all" |
| `--bx-info` | `#1f6391` | `#7cc0ea` | Bricks' info tone (badge); not used by the client yet |
| `--bx-on-status` | `#ffffff` | `#0b1a10` | Text on an ok, warn, danger or info fill (bricks badge) |
| `--bx-brand-bg` · `--bx-brand-fg` | `--bx-accent` · `--bx-on-accent` | same | Bricks' brand chip (bricks 0.4.0); not used by the client yet |
| `--bx-series-green` | `#166534` | `#4ade80` | Chart series: Grow in "Given per day" |
| `--bx-series-orange` | `#9a4708` | `#f59e0b` | Chart series: Bloom |
| `--bx-series-blue` | `#1d4ed8` | `#60a5fa` | Chart series: Micro |
| `--bx-series-violet` | `#6d28d9` | `#a78bfa` | Bricks' `violet` chart tone (bricks 0.13.0); not used by the client yet |
| `--bx-series-neutral` | `#52525b` | `#a1a1aa` | Bricks' `neutral` chart tone (F-020-T10); not used by the client yet |
| `--bx-series-teal` | `#0b6478` | `#5eead4` | Bricks' `teal` chart tone (F-020-T10); not used by the client yet |
| `--bx-series-pink` | `#b5179e` | `#f472b6` | Bricks' `pink` chart tone (F-020-T10); not used by the client yet |
| `--bx-series-yellow` | `#5a4300` | `#fde047` | Bricks' `yellow` chart tone (F-020-T10); not used by the client yet |
| `--bx-series-lime` | `#567500` | `#a3e635` | Bricks' `lime` chart tone (F-020-T10); not used by the client yet |

- Use tokens (`var(--…)`), never a new literal colour. A new colour is a new token, added here in the same change. Tints are `color-mix()` of a token with `transparent` or `--bx-surface-raised`.
- Change fill and foreground as a pair, and check contrast (WCAG AA: 4.5:1 for text, 3:1 for large text and UI parts).
- Probe health is shown by a left border colour **and** a word ("low", "high", "stale"), never colour alone.

- **Nutrient colours** (F-017) are owner data, not tokens: each supply tank's colour like its real bottle (defaults and a palette in `packages/contracts/src/kinds.ts`, chosen in Setup → the tent → Nutrient colours). They appear only as a `.swatch` (a 0.75 rem dot with a `--bx-border` border) beside the tank's or pump's name, and as the fill of a dose bar, never behind text, so contrast never depends on them.

### Type

System UI stack (`--bx-font`: Inter if installed, then bricks' `--bx-font-sans`); no web fonts are loaded; titles use the same (`--bx-font-display`). Base 16 px (`--bx-font-size-lg`), line height 1.45: Grover keeps these over the bricks foundations' 14 px and 1.5, for reading on a phone in the tent. Probe values 1.75 rem semibold with tabular numbers; room titles 1.375 rem; section labels 0.8125 rem uppercase with 0.06 em tracking in `--bx-text-muted`.

### Spacing and layout

Bricks' 4 px grid: `--bx-space-1` 4 px · `--bx-space-2` 8 px · `--bx-space-3` 12 px · `--bx-space-4` 16 px · `--bx-space-5` 20 px · `--bx-space-6` 24 px · `--bx-space-8` 32 px, plus Grover-only `--gr-space-10` 40 px (2.5 rem). Spacing is always a token or a `calc()` of tokens (half a step for the segmented control's 2 px inset). Content max width 72 rem with a 1 rem gutter. Probe tiles in an auto-fill grid (min 11 rem); control sections in an auto-fit grid (min 16 rem), so phones get one column without breakpoints.

### Borders, radii, shadows

`--bx-radius` 10 px in the Grover theme (tiles, buttons, inputs), Grover-only `--gr-radius-lg` 16 px (room cards), `--bx-radius-badge` a pill (bricks badge). 1 px `--bx-border` borders; no shadows.

### States and motion

- Hover, active, selected, disabled and focus each have one treatment. Focus is the bricks foundations' ring: a 3 px `--bx-focus` outline with a 2 px offset, always visible. Disabled is 45 % opacity with a not-allowed cursor.
- No motion yet. The bricks foundations already cut animations and transitions under `prefers-reduced-motion`.

## Components

<!-- harness: one short entry per shared component: what it is for, its source file, its variants, what not to do. Each entry is a file of its own, docs/style-guide/entries/<slug>.md holding one list item (`npm run new -- style-entry --name N --text T`), so parallel PRs that add or change entries do not edit the same file; they show at the line below in name order, and `npm run new -- style-guide` prints the guide with them. Split a long one into docs/style-guide/<Component>.md. -->

- **Room card** (`apps/client/src/app/room/room-card.*`): header (name, phase and day, auto-feed, the light line when it follows the calendar, e.g. "Light: 12 h from 06:00 · Early bloom of NL5xHaze gen 2 (most advanced)", agent status, mode, Stop all), alerts (alert lines, below), tent probe tiles, tank levels (compact tiles; a low tank gets a `--bx-danger` border and "Low: refill"), pot cards (level, pH, EC tiles, shared probes marked "(shared)", last feed line, feed preview, "Feed now"), switches, manual pump runs. Actions disable when the hub or the agent is unreachable, or the mode does not allow them; Stop all only when the hub is, since another agent may still drive the tent (B-043).
- **Alert lines** (`gr-alert-lines`, `apps/client/src/app/room/alert-lines.ts`): one line per open alert, 4 px left border and 10% tint in `--bx-warn`, or `--bx-danger` for `bad`. A warning that an agent may still be running, or that an output deleted with its agent may still be on (B-054), has a `.ghost.small` "Dismiss" at the end of the line. Used by the room card, the rig map, and above the rooms on the dashboard for agents and outputs whose tent is gone and agents that have none.
- **NERV banner** (`apps/client/src/app/app.ts`, F-008-T05): under the header on every page while NERV has not read Grover's alerts for 30 minutes, the bricks `bx-alert` (`tone="warn"`, `announce="polite"`): "NERV has not read Grover's alerts since 14 Dec, 10:05. Alerts stay open here until NERV reads them." and, while the browser has not been asked, a `.ghost.small` "Turn on notifications". The hub's notices show as system notifications with the title "Grover". With the app closed they come as Web Push, turned on per device in Setup → Notifications (F-008-T07): a hint, a `.ghost.small` "Get notifications on this device", and one `.muted` line for the state (on, blocked by the browser, no push in this browser, push off on the hub) or a `.form-errors` line when subscribing failed.
- **Segmented control** (global `.segmented`): a `fieldset` of radio inputs with a hidden legend; used for mode and chart range.
- **Buttons** (bricks `bx-button`, F-020-T03): `variant` `primary` (accent fill: always written, since bricks' default is the plain `secondary`), `ghost` and `danger` (a red outline, by the `--bx-button-danger-*` tokens in `styles.scss`); `size="sm"` for the compact one. Every client button is one, except the switch below. Their text is their name; an icon or arrow-only button gets `ariaLabel`.
- **Switch** (global `.toggle` with `role="switch"` and `aria-checked`): lights, fans, water loop. Still a native button with its own rule in `styles.scss`, as are the IT and EN buttons: both move to bricks in F-020-T12.
- **Pump control** (`apps/client/src/app/room/pump-control.ts`): the pump's state (off, waiting, running in `--bx-accent`), an amount (mL when calibrated, else s) and Run, disabled while it waits or runs; on the room card and the rig map.
- **Setup pages** (`apps/client/src/app/setup/`): a table per kind of thing with an "Edit" button per row and an "Add …" button above; the editor opens inline under its row (`.editor`, accent border) and closes on save or cancel. Labels sit above fields (`.field`), errors under them in `--bx-danger` once the field is touched, schema or hub refusals in a `.form-errors` list above the buttons. Save is the primary button, Cancel `.ghost`, Delete `.danger` and always asks first. Ids are made from the name when something is created and never edited.
- **Plants and strains page** (`apps/client/src/app/setup/plants-setup.*`, `plant-editors.ts`): plants first (harvested and ended ones hidden behind a toggle), then strains ("Bred from" joined with ×, genetics as "70 % sativa / 30 % indica"), then breeders. Origin is written "from seed", "1st cutting", "2nd cutting"…, with "of <mother>" when recorded. On the pot card the plant name links to this page, its facts on one muted line, with Switch to bloom (until its bloom date is set), Start flush (after it), Take cuttings, Harvest and End (history without a harvest, F-031); an empty pot offers Place in pot (a select of plants growing elsewhere); the pot's phase and day follow, marked "(tent calendar)" when the pot has no plant. The page groups plants as In the tent, Growing elsewhere (with age) and Past plants (harvested and ended, behind a toggle).
- **Schedule days** (`schedule-editor.ts`, F-016): a "Days" fieldset of weekday checkboxes, Mon–Fri and Sat–Sun in two groups with space between, and Every day / Weekdays / Weekend shortcuts; none ticked says "Pick at least one day." The schedule list adds the days after the rule: three or more days in a row as a range, weekdays and the weekend apart ("on 06:00–00:00, Mon–Fri"; "Sat, Sun"; "Mon, Wed · Sat").
- **Form fields** (global): text, number, date, time inputs and selects share one look (`--bx-surface-sunken`, `--bx-border` border, `--bx-danger` border when invalid); `.form-grid` lays them out in an auto-fill grid (min 12 rem); `.field.check` for a checkbox with its label; `.hint` for help text.
- **Rig map** (`apps/client/src/app/map/`, linked as "Map" next to the room name): the tent drawn from its setup, top to bottom as the water flows. Tent (switches, air and shared probes), the supply tanks in a row over a manifold line (level, "Low: refill" with a `--bx-danger` border, its pump control), a pipe to the mixing tank (level, "Feeding <pot>: <step>" or Idle), a pipe to the pots (plant link, phase and day, its alerts, feed pump control, loop switch, level/pH/EC/temperature tiles with Read, Feed now). Parts are `--bx-surface-raised` nodes with a 4 px left border: `--bx-warn` or `--bx-danger` for an alert on that part (a low tank is `--bx-danger`), with the alert's words in the node; `--bx-accent` border on the pot being fed. Alerts not on a part are listed above. One pump per supply tank and one feed pump and loop per pot are drawn; any other switch or pump is listed under "Other parts" with its control. Controls follow the room card's rules (Stop all at once, Read off when the tent is off).
- **Probe chart** (`apps/client/src/app/probe-page.ts`, F-030): the bricks `bx-line-chart` on a time axis with the phase target band (`ok` tone), local wall-clock axis and point readouts (`timeZone="local"` with real instants; each point labelled `yyyy-MM-dd HH:mm` by `localStamp`), latest value in the caption, and a "Data table" disclosure under the chart.
- **Plant page** (`apps/client/src/app/plant/`): header (name, strain · breeder · genetics · THC, origin with its line of mothers, pot, current phase and day, dates), the pot's open alerts, "In the tent" tiles (days, feeds, L given, EC and pH in range, yield), nutrient bars (mL per tank, `--bx-accent` on `--bx-surface-sunken`), the range control (Today, Last week, Last month, From start), four readings charts, "Given per day" and a log (newest first). Plant names on the pot card and the plants page link to it.
- **Plant readings charts** (F-029): the bricks `bx-line-chart` on a time axis, one per probe (Level, EC, pH, Water temperature), with one target band per phase (each over its own days, bricks `ok` tone) and dashed markers for feeds, placing, bloom, flush and harvest; the latest value in the caption, a "Data table" disclosure under each. Times read the browser's local clock: the charts pass real instants and `timeZone="local"` (bricks labels time axes in UTC by default); nothing is shifted, and `localStamp` labels each point `yyyy-MM-dd HH:mm`.
- **Given per day** (F-029): the bricks `bx-stacked-bar-chart`, mL per tank per local day from the finished feeds in the range (water left out: it is the "L given" tile). Tanks keep one tone each (Grow `green`, Micro `blue`, Bloom `orange`, Ripen `warn`, pH down `info`) and bricks adds a fill pattern per series; the owner's nutrient colours are not used there, because bricks series take tones only. "No feeds in this range." when empty.

Component entries live one per file in `docs/style-guide/entries/`; `npm run new -- style-guide` prints this guide with them in place of the line below.

<!-- style-entries -->

## Bricks mapping (F-020)

The client is moving to 🧱 bricks (`@voidbrain/bricks`, [F-020](BACKLOG.md#f-020)). Checked on 2026-11-25 against the published 0.1.0 (F-020-T01). What 0.1.0 exports: `@voidbrain/bricks/tokens` (`SEMANTIC_TOKENS`, `COMPONENT_TOKENS`, `cssVar`), `/themes` (`THEMES` base, plain, eva; `THEME_ATTRIBUTE` `data-bx-theme`; `applyTheme`, `isThemeName`), `/foundations` (`SPACE_STEPS`, `TYPE_STEPS`, `space`, `fontSize`), `/components` (`BxBadge` `bx-badge`, `BxCard` `bx-card`), `/patterns` (`PATTERNS`, empty: none has landed), `/surfaces` (NERV's genUI cards) and `/styles/*` (`tokens.css`, `foundations.css`, `themes/*.css`, `bricks.css`). It needs Angular ^22.3. Grover restyles by theme only, never by overriding a bricks component. Grover moved to 0.5.0 on 2026-11-27 (F-029-T01): the theme now also sets the semantic tokens 0.4.0 added (`--bx-brand-bg`, `--bx-brand-fg`, `--bx-series-*`); 0.4.0's card and badge changes do not reach the client, which uses neither. Grover moved to 0.33.0 on 2026-12-14 (F-020-T09): the theme also sets `--bx-series-violet`, the one semantic token added since 0.5.0; none of the breaking changes from 0.6.0 to 0.33.0 touches what the client uses (`bx-alert`, `bx-line-chart`, `bx-stacked-bar-chart`, `tokens.css`, `foundations.css`).

| Client piece | Bricks 0.1.0 | Note |
|---|---|---|
| `--bg` · `--surface` · `--surface-2` · `--line` | `--bx-surface` · `--bx-surface-raised` · `--bx-surface-sunken` · `--bx-border` | Adopted (F-020-T02): set by the Grover theme |
| `--text` · `--muted` | `--bx-text` · `--bx-text-muted` | |
| `--accent` · `--on-accent` | `--bx-accent` · `--bx-on-accent`, and `--bx-focus` for the focus ring | |
| `--ok` · `--warn` · `--bad` | `--bx-ok` · `--bx-warn` · `--bx-danger` | Bricks adds `--bx-info` and `--bx-on-status` (text on a status fill); the Grover theme sets them |
| `--radius` (10 px) | `--bx-radius` (theme sets 10 px) and `--bx-radius-badge` | |
| `--radius-lg` (16 px) | none | No large-radius semantic token; `bx-card` reads `--bx-radius`. Grover-only `--gr-radius-lg` |
| `--space-1`…`--space-4` (4–16 px) | `--bx-space-1`…`--bx-space-4` | Same values on the 4 px grid |
| `--space-5` (24 px) | `--bx-space-6` | Same value, different step |
| `--space-6` (40 px) | none | Bricks stops at `--bx-space-8` (32 px). Grover-only `--gr-space-10` |
| `--font` | `--bx-font` (theme) | |
| Font sizes (0.75–1.75 rem) | `--bx-font-size-xs`…`-2xl` (11–23 px) | Primitive scale; not a one-to-one match, so sizes move only when their component does |
| `:focus-visible` (2 px accent) | `foundations.css`: 3 px `--bx-focus`, 2 px offset | Adopted (F-020-T02) |
| Base `body` (colour, background, font) | `foundations.css` on `[data-bx-theme]` | Bricks sets 14 px body text; Grover keeps 16 px (read on a phone in the tent) |
| Reduced motion | `foundations.css` | Grover has no motion yet |
| `.sr-only`, `.skip`, box sizing, `a` colour | none | Not in bricks foundations; Grover-only for now |
| `button` (primary, `.ghost`, `.danger`, `.small`) | `BxButton` `bx-button` (`variant` primary, ghost, danger; `size="sm"`) | Adopted (F-020-T03); only the switch keeps a native rule, until F-020-T12 |
| Text, number, date, time inputs; `select` | none | bricks F-003-T01 |
| `.toggle` switch | none | bricks F-003-T01 |
| Agent and connection status (`.dot`, `.conn`) | `BxBadge` (`tone` accent, ok, warn, danger, info; `live`) | |
| `.field`, `.hint`, `field-error`, `.form-errors` | none | bricks F-003-T02 (form field) |
| Room, pot and plant cards; setup `.editor` | `BxCard` (`label`) | `bx-card` pads 20 px with a 12 px gap and `--bx-radius` corners |
| `confirm()` before harvest, bloom, flush and delete | none | bricks F-003-T04 (dialog) |
| Setup `.table`, `.table-wrap` | none | bricks F-003-T06 (data table) |
| Alert lines (`gr-alert-lines`, left border `--bx-warn`/`--bx-danger`) | none | bricks F-003-T05 (status row) |
| Probe page load error | `BxAlert` `bx-alert` (`tone="danger"`, `announce="assertive"`: `role="alert"`) | Adopted (B-029); the app-wide `.alert` banner stays Grover's |
| `.empty` | none | bricks F-003-T05 (empty state) |
| `.segmented` (mode, chart range) | none | Not planned in bricks: contributed in F-020-T07 |
| Probe and tank tiles (value, unit, label, tone) | none | Not planned in bricks: contributed in F-020-T07 |
| Plant readings charts, probe page chart, feeds per day | `BxLineChart` `bx-line-chart`, `BxStackedBarChart` `bx-stacked-bar-chart` (0.41.0) | Adopted (F-029, F-030). `--bx-chart-*` defaults read the Grover theme's tokens; nothing overridden |
| Pump control, rig map, nutrient bars and `.swatch`, schedule-days fieldset, `.form-grid` | none | Grover-only: hardware- and grow-specific, or one layout |
| genUI surfaces (`BxSurface` and the four cards) | — | Not used: the client has no model output to render |

## UI families

<!-- harness: a project with UI. One row per family of drawn things: a step or item, a group of them, a panel, a side panel or dialog, a table, a chart, a status mark. Name the one shared part that draws it (the shared library's part first, else this project's), its sizes or variants, and any project-local exception with its reason (also in the work's record). The audit's code area reads this list; a shared library keeps its own list, which consuming projects point at. A project without UI deletes this section. -->

From the Bricks mapping below (F-020); 🧱 Bricks keeps its own family list.

| Family | Shared part | Sizes or variants | Local exceptions (reason) |
|---|---|---|---|
| Item card (room, pot, plant; setup editor) | Grover `.card`, setup `.editor` | — | Bricks `BxCard` is the target, not adopted yet (Bricks mapping, F-020) |
| Status mark (agent, connection) | Grover `.dot`, `.conn` | — | Bricks `BxBadge` is the target, not adopted yet (Bricks mapping, F-020) |
| Chart (readings, probe page, given per day) | Bricks `bx-line-chart`, `bx-stacked-bar-chart` | time axis, phase target bands | — |
| Button, form field, switch | Grover globals `button`, `.field`, `.toggle` | primary, `.ghost`, `.danger`, `.small` | Grover-only while Bricks lacks them (Bricks mapping) |
| Table (setup pages) | Grover global `.table` | — | Grover-only while Bricks lacks it (Bricks mapping) |
| Segmented control; probe and tank tiles | Grover globals `.segmented`, tiles | compact tiles | Not in Bricks; to contribute (F-020-T07) |
| Rig map, pump control, nutrient bars | `apps/client/src/app/map/`, `room/pump-control.ts` | — | Hardware- and grow-specific |

## Accessibility

- Every interactive element is reachable and operable by keyboard, with a visible focus and an accessible name (`.sr-only` labels on pump amounts and switches).
- Colour never carries meaning alone. Text meets WCAG AA contrast on its real background.
- Connection state and errors use `role="status"` and `role="alert"`. A skip link jumps to `main`.

## Assets

`apps/client/public/` holds the favicon, the app icon (`icon.svg`, a white sprout and pot on the light theme's `--bx-accent` #2f7d4f with 96/512 rounded corners; `icon-192.png` and `icon-512.png` rendered from it), the web app manifest and the service worker (F-019). The manifest's `theme_color` and `background_color`, and the page's `theme-color` metas (`--bx-accent` light, `--bx-surface` dark), are the tokens' values written out: neither can read tokens, so change them together. `icon-maskable-512.png` is the same icon without rounded corners, for launchers that crop. Hardware photos and diagrams from the original build live in `docs/hardware/img/` and are documentation, not app assets.

## Writing in this repository

- Plain English, short sentences, active voice. Say what is, not what might be.
- Name things as the code names them: files, functions, commands in backticks, linked when they are paths.
- Dates are absolute (`2026-11-24`), never "yesterday" or "last week".
- One owner per fact: link to it rather than restating it. AGENTS for how to work, the backlog for status, this guide for look and voice, README for what the product does, DESIGN for how it works.

## Errors in code

- A program says what it could not do. Never catch an error and drop it: answer it (show it, return it, throw it on) or leave a comment beside it that says why nothing is done. `check:rules` refuses a new one in JavaScript and TypeScript and counts those that stand; the list only gets shorter.
- A list that was cut says so, with the number that is left ("… and 5 more"): a part is never shown as the whole. Cut with `cut` and `cutLine` from `tools/cut-lists.mjs`, and point `cutListProblems` at each of the project's own lists in a test.

## Keeping it in step

A change that adds or alters a token, a text style, a shared component or the voice updates this guide in the same PR (a component: its entry file under `docs/style-guide/entries/`). A design doc that disagrees with the code becomes a backlog record.
