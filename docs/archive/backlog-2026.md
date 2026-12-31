# Backlog archive 2026

Closed records, in closing-date order. History, not current status: see the [backlog](../BACKLOG.md).

<!-- archive-recap:start -->
## Weekly closure recaps

Closed records in this archive, grouped by closing date (Monday–Sunday). Links open the first section for that week; current status stays in the active backlog.

| Closing week | Features closed | Bugs closed |
|---|---:|---:|
| [2026-12-28 – 2027-01-03](#archive-week-2026-12-28) | 5 | 20 |
| [2026-12-21 – 2026-12-27](#archive-week-2026-12-21) | 4 | 7 |
| [2026-12-14 – 2026-12-20](#archive-week-2026-12-14) | 18 | 8 |
| [2026-11-30 – 2026-12-06](#archive-week-2026-11-30) | 6 | 8 |
| [2026-11-23 – 2026-11-29](#archive-week-2026-11-23) | 5 | 15 |
<!-- archive-recap:end -->

<a id="archive-week-2026-11-23"></a>
## Closed 2026-11-24

### F-001

**Rebuild v2: contracts, hub, agent and client**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: nothing left to do.

| | |
|---|---|
| **Issue** | Grover rebuilt from scratch on Node 24 and Angular 22: shared contracts, a hub (SQLite, MQTT broker, HTTP, MCP, dosing) and an agent (drivers, safety, outbox) replace the PHP server and the old device app; the old code is at the `legacy-v1` tag. |
| **Reproduce** | `npm install && npm test && npm run test:client && npm run build`, then `npm run dev` and open http://127.0.0.1:8080 (see [README](../README.md), "Run it"). |
| **Check** | Backend suites (contracts, agent safety, hub+agent end to end over MQTT, MCP) and client tests pass in CI on the PR; the dev stack serves the dashboard and answers reads and pump runs. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Local on 2026-11-24: 25 backend tests and 3 client tests pass, typecheck, lint and build pass, `npm run dev` answered health, probe read, pump run, dose suggestion and served the client. Closes on the merged PR's green CI. Device checks are F-003, deployment F-005. Closed 2026-11-24: #15 merged to main and CI on main passed (runs for dd8ec87, 1f80ff5, a5cf6e3).

**Estimates:** Small remaining effort. Initial estimate; revise from the scoped work and evidence. Estimated 2026-11-24; not acceptance evidence.

| Field | Value |
|---|---|
| PR / evidence | [#15](https://github.com/voidbrain/Grover/pull/15) |
| Opened | 2026-11-24 |
| Verification | CI green on main after merge, 2026-11-24 |
| Reviewed | 2026-11-24 |

</details>

---

### F-002

**Adopt the project harness (v10.9.0)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: nothing left to do.

| | |
|---|---|
| **Issue** | Grover adopts the project harness: AGENTS, area notes, backlog and rules, style guide, design doc, copied tools, lint and format, CI. |
| **Reproduce** | `npm run check:freshness`, `npm run check:backlog`, `npm run check:rules`, `npm run check:tooling`, `npm run lint`, `npm run format:check`. |
| **Check** | All of them pass in the PR's CI; `check:freshness` ends with the harness on template v10.9.0. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Applied 2026-11-24 from template tag v10.9.0. Optional parts not adopted: parallel work, work items, scoped verification, work usage, solution profile, push guard. Maintenance enforcement is on as the template default. Closes on the merged PR's green CI. Closed 2026-11-24: #15 merged to main and CI on main passed (runs for dd8ec87, 1f80ff5, a5cf6e3).

**Estimates:** Small remaining effort. Initial estimate; revise from the scoped work and evidence. Estimated 2026-11-24; not acceptance evidence.

| Field | Value |
|---|---|
| PR / evidence | [#15](https://github.com/voidbrain/Grover/pull/15) |
| Opened | 2026-11-24 |
| Verification | CI green on main after merge, 2026-11-24 |
| Reviewed | 2026-11-24 |

</details>

---

### B-001

**Default branch is `master`; the old GitHub Pages site may still be live**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: nothing left to do.

| | |
|---|---|
| **Issue** | The harness assumes `main`; Grover uses `master` (configured through `defaultBranch`). The removed Pages workflow published a client that talks to the retired PHP endpoint. |
| **Reproduce** | Read [the decision record](decisions/default-branch.md); `gh repo view voidbrain/Grover --json defaultBranchRef`; check Settings → Pages. |
| **Check** | One option chosen; with a rename, `defaultBranch` and the AGENTS project line are removed and CI triggers on `main`. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Owner chose on 2026-11-24: rename to `main` and unpublish the old site. Done the same day with `gh`: `gh repo view voidbrain/Grover --json defaultBranchRef` prints `main`, open PRs #3–#14 retargeted to `main`, `gh api repos/voidbrain/Grover/pages` returns 404. In the rebuild change: `defaultBranch` removed from `.harness.json`, the AGENTS `master` project line removed, CI triggers on `main`. Closes when that PR's CI passes on `main`. Closed 2026-11-24: #15 merged to main and CI on main passed (runs for dd8ec87, 1f80ff5, a5cf6e3).

**Estimates:** Small remaining effort. Initial estimate; revise from the scoped work and evidence. Estimated 2026-11-24; not acceptance evidence.

| Field | Value |
|---|---|
| PR / evidence | [#15](https://github.com/voidbrain/Grover/pull/15) |
| Opened | 2026-11-24 |
| Verification | Repository settings checked with `gh` 2026-11-24; CI green on main after merge |
| Reviewed | 2026-11-24 |

</details>

---

### B-003

**Safety and robustness findings from the review of #15 to #17**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: nothing left to do.

| | |
|---|---|
| **Issue** | An independent review on 2026-11-24 found: queued pump runs starting after Stop all, mode change or shutdown; a stop lost while a relay was switching on; a feed starting its next pump after Stop all; pumps with `maxRunMs` 0 running uncapped; MCP23017 active-low relays switched on at init and shutdown; a feed left "running" after an agent power cut, a race between two feeds, manual pump runs mid-feed, a switch-off failure not retried, no Host/Origin check on the HTTP API, a deleted pot's probes becoming the tent's shared pair, migration 2 carrying auto-dose into auto-feed, negative pot levels, and a feed left unknown after a command timeout. A re-review of the fixes found: finished feeds recorded as aborted (status overtaking queued events, network drops, hub restarts), an aborted feed switching off lights for hours, a tent reservation leaking on a planning error, old uncapped pump rows breaking the hub, scheduled pump runs entering a feed, a stuck relay freezing the pump queue, IPv6 allowed hosts, and a cancelled feed reporting into a closed outbox at shutdown. |
| **Reproduce** | The tests named in the Check row fail on the code before the fix (four of the safety bugs were reproduced by the reviewer with scripts). |
| **Check** | `actuators.test.ts` (stop drops queued runs; stop while switching on; no cap no run; failed switch-off retried), `feed.test.ts` (Stop all during a re-check), `hardware.test.ts` (MCP23017 off levels), `feeder.test.ts` (race, agent offline, timeout, hub restart), `setup.test.ts` (pot delete cascade, Host/Origin/JSON guard, migration resets auto-feed), `e2e.test.ts` (no manual pumps during a feed; Stop all aborts it), `contracts.test.ts` (pump cap in the schema, negative level), `agent.test.ts` (scheduled pumps wait during a feed; failed window switch retried), and the re-review cases in `feeder.test.ts`, `feed.test.ts`, `actuators.test.ts` and `setup.test.ts` (migration 3) all pass. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Each finding started with a failing test, then the fix, on `feat/f011-feed-cycle` (2026-11-24). One test's expectation changed on purpose: "stop releases the queue so later runs still happen" became "stop drops queued runs" (Stop all is an emergency stop). The review found no issue in MQTT auth/ACL, token hashing or the SQL built from strings. The re-review (same day) confirmed the 15 findings fixed or partly fixed and found the second round listed in Issue, fixed the same way. Closes on #17's green CI after merge. Closed 2026-11-24: #17 merged to main and CI on main passed (runs for dd8ec87, 1f80ff5, a5cf6e3).

**Estimates:** Small remaining effort. Initial estimate; revise from the scoped work and evidence. Estimated 2026-11-24; not acceptance evidence.

| Field | Value |
|---|---|
| PR / evidence | [#17](https://github.com/voidbrain/Grover/pull/17) |
| Opened | 2026-11-24 |
| Verification | CI green on main after merge, 2026-11-24 |
| Reviewed | 2026-11-24 |

</details>

---

### B-004

**A probe read was stored only when the agent's reading event arrived**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: fix merged in #18 with green PR CI; main green since bc36108 (#19).

| | |
|---|---|
| **Issue** | `POST /api/probes/<id>/read` returned the value, but the hub stored it only when the agent's separate reading event came through the outbox. A feed planned right after a read (the e2e test on CI, 2026-11-24) saw no fresh readings and was refused. |
| **Reproduce** | `apps/hub/test/commands.test.ts`: a fake agent that answers a read and never sends the event; before the fix nothing was stored. |
| **Check** | The test passes: the read is stored and announced when the agent answers, and the agent's later event for the same reading (same time, which the ack now carries) is not stored twice. CI passes on #18. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-24: fix merged in #18 with green PR CI; main green since bc36108 (#19). Found by CI on #18 (run 45460424727). Fixed on `feat/f012-plants`: the agent's ack carries the reading's own time; `Commands.readProbe` and the Feeder's pre-feed readings store and announce the value from the ack. Closes on #18's green CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#18](https://github.com/voidbrain/Grover/pull/18) |
| Opened | 2026-11-24 |
| Verification | 2026-11-24: PR CI green on #18; the first main run after merge (448a499) failed in this record's e2e read test, which assumed the newest reading was the manual one while scheduled reads add others; #19 (789002c) made the test look for the read value; main green since bc36108. |
| Reviewed | 2026-11-24 |

</details>

---

### B-005

**Run on a pump queued another run on each click while it ran**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-24: fix merged in #22 with green PR CI and a green main run after merge (7ca3266).

| | |
|---|---|
| **Issue** | Reported by the owner on 2026-11-24: Run (Pumps, by hand) stayed enabled while the pump ran, because its request ends as soon as the Pi queues the run. Each extra click queued another run, so a pump could run several times in a row; NERV or a second browser could do the same. |
| **Reproduce** | `apps/agent/test/actuators.test.ts`, "a pump that is running or waiting cannot be queued again": before the fix the second run was accepted. On the dashboard: click Run twice. |
| **Check** | The agent refuses a run for a pump that is waiting or running ("already running / waiting"); the dashboard keeps Run disabled, showing "waiting" then "running", from the click until the Pi reports the pump off (or its cap plus a minute, if that report is lost); the test passes. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-24: fix merged in #22 with green PR CI and a green main run after merge (7ca3266). Fixed 2026-11-24 on `fix/b005-run-once`: `Actuators` tracks a busy state per pump (waiting / running) and refuses another run until the first settles; the client tracks pending runs until the "off" actuation. Other buttons checked: Feed now is disabled while a feed runs, switches and plant actions are disabled while their request is in flight and act once. Closes on the PR's green CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#22](https://github.com/voidbrain/Grover/pull/22) |
| Opened | 2026-11-24 |
| Verification | 2026-11-24: PR CI green on #22 and the main run after merge (7ca3266) green. |
| Reviewed | 2026-11-24 |

</details>

---

## Closed 2026-11-25

### B-007

**A pump whose switch-on fails is not treated as possibly running**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-25: fix merged in #32 with green PR CI and a green main run after merge (b62a29b).

| | |
|---|---|
| **Issue** | When a driver's `set(true)` throws, `Actuators` settles the run as not started: the pump is neither on nor stuck, and the watchdog never retries switching it off. If the write reached the chip although it reported an error, and the driver's own roll-back also failed (a dead I²C bus), the pump could keep running with no cap. Found in the second review of #29 (F-018) on 2026-11-24. Changing `actuators.ts` needs the owner's approval (AGENTS.md safety rules). |
| **Reproduce** | A driver whose `set(true)` writes the pin, then throws, and whose `set(false)` also throws: after `run()`, `isOn` is false and `stuckPump()` is null. |
| **Check** | With approval: a failed switch-on tries `set(false)`; if that fails too, the pump is marked stuck (no other pump runs, the watchdog retries off). An actuators test shows it, and the existing limits still hold. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-25: fix merged in #32 with green PR CI and a green main run after merge (b62a29b). 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): B-007-T01, B-007-T02. Found 2026-11-24. The owner approved the change on 2026-11-24 ("ok"). Fixed in #32: the failing actuators test is committed first; `Actuators.turnOn` now switches off again after a failed switch-on and, if that fails too, marks the actuator on and stuck. The other limits are unchanged (the existing actuators tests pass). The owner asked whether the Pi can tell a failure: it sees writes the expander does not acknowledge; reading the output register back and sensing the pump's current are not done. Review of #32 (no blocker), failing tests committed first: switching on a switch marked stuck answered without a write (now a real switch-on that clears the stuck mark); a light window could be lost while its switch was stuck (the schedule now switches a stuck switch on for real); the off after a failed switch-on reported a run time (now none), and the watchdog's fault now says the switch-off had failed rather than "ran past its cap". Closes when #32 merges on green CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#30](https://github.com/voidbrain/Grover/pull/30) (steps) |
| Opened | 2026-11-24 |
| Verification | 2026-11-25: PR CI green on #32 and the main run after merge (b62a29b) green; owner approved the safety change 2026-11-24 |
| Reviewed | 2026-11-24 |

</details>

---

### B-002

**`check:conventions` does not see the client in this monorepo**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-25: check:conventions reads apps/client/src since the harness v10.20.0 reconcile (#36: tools/check-conventions.mjs copied, conventions.sourceDirs set); a planted standalone: true in apps/client/src/app/dashboard.ts made it exit 1 on 2026-11-25 and was removed before commit; closes with #36 green CI.

| | |
|---|---|
| **Issue** | `tools/check-conventions.mjs` walks `src/`, `tools/` and `e2e/` under the repository root; Grover's Angular code is under `apps/client/src`, so the convention check passes without checking it. |
| **Reproduce** | `npm run check:conventions` reports no problems even after adding `standalone: true` to a client component. |
| **Check** | The check finds the planted problem in `apps/client/src`. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-25: check:conventions reads apps/client/src since the harness v10.20.0 reconcile (#36: tools/check-conventions.mjs copied, conventions.sourceDirs set); a planted standalone: true in apps/client/src/app/dashboard.ts made it exit 1 on 2026-11-25 and was removed before commit; closes with #36 green CI. 2026-11-25: correction: B-002-T02 waits on project-harness:F-098-T01 (released), the step where the setting and the check change land, plus the release that ships it (F-098 is on the template's main, PR #253); not F-098-T03. 2026-11-25: owner decision (B-002-T01 closed): agreed, the template makes the convention check's source folder configurable; recorded in project-harness as F-098 (template PR #253). B-002-T02 waits on project-harness:F-098-T03 (the release) and stays waiting until it, through B-002-T03; on harness v10.10.0 or later that wait can become a real `dependsOn` with `externalMet`. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): B-002-T01, B-002-T02. Depends on project-harness: a configurable source root for `check-conventions` (not yet recorded in the template's backlog). B-002-T01, an owner decision, stands for that dependency, so B-002-T02 waits until the template record exists. Template change (a configurable source root in `.harness.json`); this project then reconciles. Lint covers part of the same rules meanwhile.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#30](https://github.com/voidbrain/Grover/pull/30); [#33](https://github.com/voidbrain/Grover/pull/33); [#34](https://github.com/voidbrain/Grover/pull/34); [#36](https://github.com/voidbrain/Grover/pull/36) |
| Opened | 2026-11-24 |
| Verification | Verified 2026-11-25: planted-problem check, check:conventions exit 1 |
| Reviewed | 2026-11-25 |

</details>

---

## Closed 2026-11-26

### F-099

**Reconcile project-harness v10.20.0 → v10.21.4**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-26: Reconciled to v10.21.4 in #45: copied files from the tag, pull-requests.md refreshed, version bumped; check:freshness reports no harness update, check:fast green; the merge waits for green PR CI.

| | |
|---|---|
| **Issue** | `.harness.json` names v10.20.0 while the template has released up to v10.21.4. Coordinator gap review 2026-11-26, proposal 14 ("Behind the harness"), accepted by the owner. |
| **Reproduce** | `npm run check:freshness` on `main`: it reports the harness template v10.21.4 and the files to update or reconcile. |
| **Check** | `.harness.json` names v10.21.4; `check:freshness` reports no harness update; `check:fast` and CI on the PR pass. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-11-26: Reconciled to v10.21.4 in #45: copied files from the tag, pull-requests.md refreshed, version bumped; check:freshness reports no harness update, check:fast green; the merge waits for green PR CI. Opened 2026-11-26 from the coordinator gap review (proposal 14, owner accepted all proposals). F-099-T01 does the reconcile in a session of this repository, under APPLY.md.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Opened in [#43](https://github.com/voidbrain/Grover/pull/43) |
| Opened | 2026-11-26 |
| Verification | check:freshness and check:harness clean 2026-11-26 |
| Reviewed | 2026-11-26 |

</details>

---

### B-014

**User-facing text names backlog IDs: two calibration hints in Setup say "(backlog F-004)"**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-26: Merged in #66 on green CI (main d57d5c2 green; #66 PR checks green): the user-text-ids test, committed failing first, passes and guards new strings.

| | |
|---|---|
| **Issue** | Reported by the owner through the coordinator, 2026-11-26: "this happened on nerv too many times". Backlog IDs are for the repository, not for the owner. The probe editor's hint (`apps/client/src/app/setup/probe-editor.ts`, "Analog probes report volts until calibration exists (backlog F-004).") and the room's auto-feed hint (`apps/client/src/app/setup/room-setup.html`, "Leave it off until the probes are calibrated (backlog F-004).") showed one. Nothing stopped a new one: 𖣂 nerv guards this with a test (nerv:B-102, `test/user-text-ids.test.ts`). |
| **Reproduce** | Setup → a room → an analog pH or EC probe, and the room's auto-feed switch on: the hints end with "(backlog F-004)". |
| **Check** | No string or template literal in `apps/*/src`, `packages/*/src` or the client's public scripts, and no Angular template, names a backlog ID (F- or B- and three digits) outside comments; a test fails on a new one and shows file and line; the two hints keep their meaning without the ID. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-26: Merged in #66 on green CI (main d57d5c2 green; #66 PR checks green): the user-text-ids test, committed failing first, passes and guards new strings. 2026-11-26: opened and fixed. `apps/hub/test/user-text-ids.test.ts` ports nerv:B-102's idea: it parses every TypeScript and JavaScript source with the TypeScript compiler and checks string and template literals (inline Angular templates included; HTML comments ignored), and checks every `.html` template with its comments stripped; code comments may name IDs. Committed failing first: it found exactly the two hints above (the sweep found no others: hub messages, alerts and MCP tool descriptions were already clean). The hints now read "…until they are calibrated." and "…until the probes are calibrated."

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Test first, then the fix, in one PR; [#66](https://github.com/voidbrain/Grover/pull/66) |
| Opened | 2026-11-26 |
| Verification | 2026-11-26: PR #66 CI green; the test fails on a backlog ID in a user-facing string or template and shows file and line |
| Reviewed | 2026-11-26 |

</details>

---

### B-013

**Two imported old records on the Calvary hub need the owner's word: the placeholder strain '–' and Dos Si Dos 33's dates**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-26: #68 merged on green CI (importer fix with its failing-first test, B-013-T03); the owner's answer applied on the Calvary hub through its API after a backup and read back over MCP (B-013-T02).

| | |
|---|---|
| **Issue** | Found by the owner's import on the Calvary hub, 2026-11-26 ([F-012](../work/records/F-012.md), F-012-T02). (1) The old dump has a strain named '–' (old id 20), a placeholder; it was imported as a strain with id `item` and name '–', and two old plants use it: legacy-1 and legacy-4 (both started 2021-10-01, bloom 2022-01-30), whose old breeder id 89 is unknown. The import now names such a strain `legacy-strain-20` (F-012-T03), but the hub already holds `item`. (2) Old plant legacy-8, Dos Si Dos 33, has bloom 2022-04-01 before its start 2022-06-04: the old record says so; nothing was invented. Nothing was changed on the hub. |
| **Reproduce** | On the hub, Setup → Plants and strains: the strain '–' and the plants "– (old #1)" and "– (old #4)"; the plant "Dos Si Dos 33 (old #8)" with its dates. Or the MCP tool `grover_plants`. |
| **Check** | The owner's choice for each question is recorded here; if it changes data, a backup of the hub database is taken first and the change is applied and read back (`grover_plants`). |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-26: #68 merged on green CI (importer fix with its failing-first test, B-013-T03); the owner's answer applied on the Calvary hub through its API after a backup and read back over MCP (B-013-T02). 2026-11-26, owner's answer (B-013-T01, in chat): 1 → (c) keep plants legacy-1 and legacy-4, rename the strain '–' (id `item`) to "Unknown (old record)" with id `legacy-strain-20`; 2 → leave legacy-8's dates as imported. B-013-T02, same day, on the Calvary hub by an agent over SSH with the owner's OK: backup first (`hub-before-b013-20261126-2214.sqlite`), then through the hub's own API: strain `legacy-strain-20` "Unknown (old record)" created with `item`'s fields, plants legacy-1 and legacy-4 moved to it, `item` deleted (no SQL, hub kept running). Finding (B-013-T03): 20 other strains (Acapulco, Hawaii 93, Mango 2001, KC36, White Gorilla Haze, Dos Si Dos 33 and 14 more) had parent `item`. Not an id collision: in the old dump their lineage is '20', the placeholder, which the old app used for "parents not known" (strains 21–40 were created right after it with lineage 20), so the import turned "unknown" into a fake parent. Fixed in the importer (failing test committed first): a placeholder strain is never a parent, and it is imported as "Unknown (old record)", so importing again after the rename adds nothing (dry run on the legacy-v1 dump: 6/33/16, then 0/0/0). On the hub the same 20 strains were saved with no parents through the API. Read back the same day with MCP `grover_strains` and `grover_plants`: 33 strains, 17 plants, no `item` anywhere; `legacy-strain-20` "Unknown (old record)" with plants legacy-1 and legacy-4; the only parents left are the real ones (Brain Damage, Cheese, Frosted Guava, Lava Cake, Runtz, Northern Lights lines, Skunk #1, Amnesia Haze); legacy-8 unchanged (start 2022-06-04, bloom 2022-04-01). The plant names "– (old #1)" and "– (old #4)" were left as they are (not part of the answer; the owner can rename them in Setup). Assumption, cheap to undo: the importer uses the owner's name for the placeholder too.

2026-11-26: opened from F-012-T03. Questions for the owner, in plain words (B-013-T01):

1. The two old plants #1 and #4 have no strain name in the old records (just a dash). What should they be? (a) leave them as they are; (b) you tell me which strain they were (and the breeder, if you know), I set it and remove the empty '–' strain; (c) keep them but call the strain "Unknown (old record)", and rename its id to `legacy-strain-20`.
2. Old plant #8, Dos Si Dos 33, says it started flowering (2022-04-01) two months before it was started (2022-06-04). Do you remember the right dates? If not, I leave them as the old records say.

Answer in chat, for example: "1b: Northern Lights, Sensi Seeds; 2 leave". You can also fix both yourself in Setup → Plants and strains.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Opened with the F-012-T03 fixes; [#65](https://github.com/voidbrain/Grover/pull/65); [#68](https://github.com/voidbrain/Grover/pull/68); closed in [#69](https://github.com/voidbrain/Grover/pull/69) |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-26 |

</details>

---

## Closed 2026-11-27

### B-015

**The number fields of a grow calendar phase overlap each other (Setup → Default photoperiod, doses and ranges)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: Closed 2026-11-27: PR #70 merged (failing e2e test, fix); owner visual check B-015-T02 passed on the Calvary hub at 114188b with the client rebuilt, 'grover ok' ~00:05 CET.

| | |
|---|---|
| **Issue** | Owner report 2026-11-26: in the hub client, Setup → the "Default photoperiod" calendar, the dose fields ("selects" in the report: number inputs with spinners) overlap each other. Cause: Grover's own layout, not a 🧱 bricks component (the page uses plain inputs and Grover's `.field` / `.ranges` grid in `apps/client/src/styles.scss` and `calendar-setup.ts`; bricks supplies only tokens here). A grid or flex item keeps `min-width: auto`, so a number input (intrinsic width about 20 characters, and no `width: 100%` unlike text inputs) stayed wider than its 9rem column and spilled into the next one; the same hit Days and Light hours in the 12rem form grid. |
| **Reproduce** | `npm run e2e -- calendar-setup` on a `main` before the fix: `e2e/calendar-setup.spec.ts` finds overlapping input boxes in Phase 1. By hand: [owner check page](../acceptance/b-015-calendar-fields.md). |
| **Check** | No two number inputs of a calendar phase overlap at desktop width (`e2e/calendar-setup.spec.ts`, committed failing first); the owner sees the dose fields and range pairs side by side without overlap, at desktop and phone width, on the hub. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: Closed 2026-11-27: PR #70 merged (failing e2e test, fix); owner visual check B-015-T02 passed on the Calvary hub at 114188b with the client rebuilt, 'grover ok' ~00:05 CET. 2026-11-26: B-015-T01 done: failing e2e test committed first (6 overlapping pairs on Phase 1), then `.field { min-width: 0 }` and `.field input[type='number'] { width: 100%; min-width: 0 }` in `apps/client/src/styles.scss`; `npm run e2e` passes locally. The e2e suite does not run in CI, so CI does not guard this test. 2026-11-27: B-015-T02 done: after the hub was updated to 114188b and the client rebuilt (`npm run build`), the owner checked the calendar on the Calvary hub at about 00:05 CET and answered "grover ok": no overlapping fields. Hub-side visual check passed (desktop width; phone width not separately reported).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#70](https://github.com/voidbrain/Grover/pull/70) (failing e2e test, fix, owner check page) |
| Opened | 2026-11-26 |
| Verification | Owner visual check on the Calvary hub, 2026-11-27 ("grover ok") |
| Reviewed | 2026-11-26 |

</details>

---

### B-016

**README does not say how to update the hub on a Raspberry Pi: pulling code without `npm run build` keeps serving the old client**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: Closed 2026-11-27: README section added in this docs-only PR; green CI on it is the check.

| | |
|---|---|
| **Issue** | Found 2026-11-27 while updating the Calvary hub: the hub serves the prebuilt client in `apps/client/dist`, so two updates by pulling code without `npm run build` looked applied but kept serving the old screens. README had a deploy section and no update section. |
| **Reproduce** | `grep -n "Updating the hub" README.md` finds nothing on a `main` before the fix. |
| **Check** | README has an "Updating the hub on a Raspberry Pi" section next to "Deploying on a Raspberry Pi": backup, get the code (also by git bundle without DNS), `npm ci` only if the lockfile changed, `npm run build`, restart, check and force-refresh. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: Closed 2026-11-27: README section added in this docs-only PR; green CI on it is the check. 2026-11-27: B-016-T01 done: the README section is written. A documentation gap, not a rule.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#72](https://github.com/voidbrain/Grover/pull/72) (README section; also closes B-015) |
| Opened | 2026-11-27 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### B-006

**An upgraded agent drops its cached config until the hub answers**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #44 merged at 2eceb42, CI 45769844330 green.

| | |
|---|---|
| **Issue** | `AgentConfig.protocol` must equal `PROTOCOL_VERSION`. After an agent upgrade (each protocol bump: 4 for calibration, 5 for weekdays), the agent fails to parse its own cached `config.json` on start and runs nothing (lights, fans, loops, reads) until the hub reconnects and sends a new config. The agent must keep working without the hub (AGENTS.md). Found in the review of #27 on 2026-11-24. |
| **Reproduce** | Start an agent with a cached config whose `protocol` is one lower and no hub: no schedule runs. |
| **Check** | An agent test: a cached config of the previous protocol is used (its new fields at their defaults) and the agent's schedules run with no hub; a config of a newer or unknown protocol is still refused with a fault. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #44 merged at 2eceb42, CI 45769844330 green. 2026-11-26: B-006-T01 implemented: the agent runs a cached config of the previous protocol (`parseCachedConfig`) and refuses a newer, unknown or unreadable one with a `config` fault. Test: `apps/agent/test/agent.test.ts` ("a cached config of the previous protocol runs its schedules with no hub (B-006)" and the two refusal tests), committed failing first; the fix did not edit them. Close on green CI with `npm run work:close`. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): B-006-T01. Found 2026-11-24 in the review of #27. Start with the failing agent test.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#30](https://github.com/voidbrain/Grover/pull/30); [#44](https://github.com/voidbrain/Grover/pull/44) |
| Opened | 2026-11-24 |
| Verification | Unit/integration · 2026-11-27 · Test: apps/agent/test/agent.test.ts passed in #44 CI 45769844330 |
| Reviewed | 2026-11-27 |

</details>

---

### B-008

**The feed end-to-end test fails now and then on CI: feed done, mixing tank not emptied**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #38 merged at 14dfdff, CI 45609993978 green and >28 subsequent CI runs passed e2e.test.ts; independent review clean.

| | |
|---|---|
| **Issue** | `apps/hub/test/e2e.test.ts`, "a feed runs end to end": the feed ends `done`, yet the simulated mixing tank still holds 0.3 L or more (`mixing tank emptied` fails). PR CI run 45487054804 failed on `a790c83`; run 45487113564 passed on `55c7c70`, a docs-only commit on the same code. Earlier failures of the feed tests (runs 45460424727, 45461154747) were on branches still changing. Not known: a race in the test or the simulated drivers, or a feed reported done before the transfer pump emptied the tank (a product defect). Found by the delivery audit of 2026-11-25. |
| **Reproduce** | 10 serial local runs all passed. Under load it fails: 2026-11-25, `node --test apps/hub/test/e2e.test.ts` ten at a time with 12 CPU burners failed 3 to 11 of 30 runs, each ending `done (time allowed used)` with 0.35 to 3.7 L in the mixing tank. Deterministic: `apps/hub/test/fast-rig.test.ts`. |
| **Check** | The cause is named with evidence; if it is the feed logic, a failing test shows it first and the fix makes it pass; the test passes in 30 repeated runs under CPU load (for example `stress` or several runs in parallel) and on the next 10 CI runs. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #38 merged at 14dfdff, CI 45609993978 green and >28 subsequent CI runs passed e2e.test.ts; independent review clean. 2026-11-25: cause found, a test-rig race, not feed logic. The e2e rig ran every pump at 1000 times its flow. The simulated pumps deliver for as long as they are really on, and on a busy runner each pump goes off tens of ms late. A feed's water is five 20 ms runs, so about 50 ms of lateness per run added up to 4.7 L to a 2 L batch. The transfer's allowance (1.5 times the batch, one 120 ms slice) could not move that, so the feed ended `done` with the tank full. On the real rig a run lasts seconds and the same lateness is a few mL. Fix in [#38](https://github.com/voidbrain/Grover/pull/38): `apps/hub/test/fast-rig.ts` runs supply pumps at 100 times their flow and transfer pumps at 1000 times. No assertion or timeout changed. 60 of 60 runs passed under the same load. Next: Verified after the next 10 CI runs pass this test.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Test: `apps/hub/test/fast-rig.test.ts` (fails without the fix: 5.33 L left). [#38](https://github.com/voidbrain/Grover/pull/38) (CI 45609993978 green). Review: independent fresh-context subagent review of #38 (2026-11-27), no findings. CI runs [45487054804](https://github.com/voidbrain/Grover/actions/runs/45487054804) (fail) and [45487113564](https://github.com/voidbrain/Grover/actions/runs/45487113564) (pass, docs-only change); [#37](https://github.com/voidbrain/Grover/pull/37) |
| Opened | 2026-11-25 |
| Verification | Unit/integration · 2026-11-27 · Test: apps/hub/test/fast-rig.test.ts passed in #38 CI 45609993978, 60/60 local CPU-load runs, and >28 consecutive CI runs through #72 (45909002027) |
| Reviewed | 2026-11-27 |

</details>

---

### B-010

**Held threshold alerts read as if the value were still past the threshold, and threshold checks lack float tolerance**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #39 merged at ec23d79, CI 45656882670 green.

| | |
|---|---|
| **Issue** | While a threshold alert is held inside its hysteresis margin (`F-008-T02`), `Alerts` formats the same message as when the reading is past the threshold — for example `Grow tank low (3.4, alert below 3): refill it. Feeds that need it are refused until then.` when `tank-grow` is at `3.4` (`alertBelow: 3`, clear point `3.5`), or `Air temperature at 31.6, above 32.` when `air-temp` is at `31.6` (`alertAbove: 32`, clear point `31.5`). In addition, `r.value < probe.alertBelow` and `r.value > probe.alertAbove` used exact comparisons without floating-point tolerance (`0.7 - 0.4 < 0.3` and `0.1 + 0.2 > 0.3` in IEEE-754). |
| **Reproduce** | Push `2.9` then `3.4` on `tank-grow` (`alertBelow: 3`, margin `0.5`), or push `0.7 - 0.4` on an EC probe with `alertBelow: 0.3` (`apps/hub/test/alerts.test.ts`). |
| **Check** | While held inside the hysteresis margin, the alert message states the current value, the threshold, and that the alert is held until the value passes the clear point (`at least <clear>` for `alertBelow`, `at most <clear>` for `alertAbove`); threshold comparisons use a tolerance (`EPSILON`) so floating-point noise at the threshold neither trips nor misclassifies an alert; failing test committed first in `apps/hub/test/alerts.test.ts` and kept unchanged by the fix. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #39 merged at ec23d79, CI 45656882670 green. 2026-11-25: B-010-T01 implemented in [#39](https://github.com/voidbrain/Grover/pull/39): failing tests committed first in `apps/hub/test/alerts.test.ts`, then `apps/hub/src/alerts.ts` updated to compare thresholds with `EPSILON` tolerance, strip IEEE-754 rounding noise from formatted numbers, and state the value, threshold and clear point while held inside the hysteresis margin (`docs/DESIGN.md` updated). Closes after [#39](https://github.com/voidbrain/Grover/pull/39) merges on green CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Test: `apps/hub/test/alerts.test.ts` (`B-010: held threshold alerts state the value, threshold and clear point…`, `B-010: threshold comparisons use a tolerance…`; committed failing first). [#39](https://github.com/voidbrain/Grover/pull/39) |
| Opened | 2026-11-25 |
| Verification | Unit/integration · 2026-11-27 · Test: apps/hub/test/alerts.test.ts passed in #39 CI 45656882670 |
| Reviewed | 2026-11-27 |

</details>

---

### B-011

**Client specs are type-checked; the hysteresis test reads the probe kinds from the contract**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #50 merged at aeada6c, CI 45801466993 green.

| | |
|---|---|
| **Issue** | Two dormant checks found by the coordinator's sweep, 2026-11-26: `typecheck` ran `apps/client/tsconfig.app.json`, which excludes `*.spec.ts`, so the client specs ran unchecked under Vitest (T5, proposal 9); and "threshold alerts have a positive hysteresis margin for every probe kind" iterated a hand-written list of five kinds, so a new probe kind was not checked (C5, proposal 15). |
| **Reproduce** | On `main` `080194c`: `package.json` `typecheck` has no spec config; `apps/hub/test/alerts.test.ts:29-33` lists the kinds by hand. |
| **Check** | `npm run typecheck` (CI) also runs `tsc -p apps/client/tsconfig.spec.json --noEmit` and passes (no error found when added); the hysteresis test iterates `PROBE_KIND_IDS` from `@grover/contracts` and asserts `ALERT_HYSTERESIS` has exactly those keys. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #50 merged at aeada6c, CI 45801466993 green. 2026-11-26: owner accepted every fix of the dormant-checks sweep in chat ("Accept all fixes"). B-011-T01 implemented: spec config added to `typecheck` (10 spec files, no error); the test derives the kinds from the contract (passes; no defect found, the test was weak, not the code). Closes when the PR merges on green CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#50](https://github.com/voidbrain/Grover/pull/50) |
| Opened | 2026-11-26 |
| Verification | Unit/integration · 2026-11-27 · Test: apps/hub/test/alerts.test.ts and tsc -p apps/client/tsconfig.spec.json passed in #50 CI 45801466993 |
| Reviewed | 2026-11-27 |

</details>

---

### F-010

**Hub data retention and backups**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: #46 (CI 45783622309) and #47 (CI 45784283819) merged on green CI.

| | |
|---|---|
| **Issue** | Readings every 5 minutes for 5 probes grow the SQLite file on the Pi's SD card without bound, and there is no backup. |
| **Reproduce** | `npm run dev` for a while, then inspect `data/dev/hub.sqlite`. |
| **Check** | Old readings are downsampled (for example hourly after 30 days), a `backup` command writes a consistent copy, and both are tested. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: #46 (CI 45783622309) and #47 (CI 45784283819) merged on green CI. 2026-11-26: F-010-T02 implemented: `npm run hub -- backup <file>` writes a consistent copy with `VACUUM INTO` and refuses an existing file or a missing database (`apps/hub/src/backup.ts`); `apps/hub/test/backup.test.ts` backs up a running hub, restores the copy and reads its rooms and readings, and runs the command itself; README "Backups" names it. Both steps implemented: close on green CI with `npm run work:close`. 2026-11-26: F-010-T01 implemented: readings older than 30 days keep the first of each clock hour per probe (`Store.downsampleReadings`, `apps/hub/src/retention.ts`), run when the hub starts and hourly; tested in `apps/hub/test/retention.test.ts` (invented readings, including the start-up run); DESIGN.md "Data retention" names the rule. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-010-T01, F-010-T02. Use SQLite `VACUUM INTO` for the backup.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#30](https://github.com/voidbrain/Grover/pull/30); [#46](https://github.com/voidbrain/Grover/pull/46); [#47](https://github.com/voidbrain/Grover/pull/47) |
| Opened | 2026-11-24 |
| Verification | Unit/integration · 2026-11-27 · apps/hub/test/retention.test.ts (#46 CI 45783622309) and apps/hub/test/backup.test.ts (#47 CI 45784283819) green |
| Reviewed | 2026-11-27 |

</details>

---

### B-017

**grover_strains and the other MCP read results are pretty-printed with every null field and repeated strain objects: NERV cuts them to fit its budget and shows only part of the list**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: Owner check passed 2026-11-27 about 09:30 CET on NERV-01 (runs 556b518a+; Calvary hub abaa053 after the compact-MCP fix and the removal, with a backup, of the repeated importer note from all 33 strains; grover_strains now 5,188 characters). nerv chat "quali genetiche ho?" called grover.grover_strains (grant, Sync Ratio 100%) and answered in Italian grouping 32 strains by sativa/indica/balanced (Haze, Amnesia Haze, Brain Damage, Skunk #1, Cheese; about 19 balanced incl. Northern Lights #5 x Haze; Acapulco, Afgani, Hawaii 93, KC36, Mango 2001, Northern Lights #5, Frosted Guava, Lava Cake); nothing cut off, no incomplete note, no refusal; the 33rd strain is the placeholder Unknown (old record), reasonably omitted. Sortie 606e811f-9650-4359-a6de-4cdf5843a0d1. Fix: #74 merged on green CI. Live note cleanup on Calvary via the hub API, backup ~/grover-backups/hub-before-notes-20261127-0924.sqlite.

| | |
|---|---|
| **Issue** | Found by the owner 2026-11-27 08:38 (NERV sortie S-DFCA, "quali genetiche ho?"): `grover_strains` returned about 9 KB for 33 strains (2-space indentation, every null field, and an `ancestry` block repeating full strain objects). NERV shortens tool results to its model budget, so Misato saw 8 of 33 strains and said the list may be incomplete. |
| **Reproduce** | Call `grover_strains` with 33 strains in the hub: the text is indented and several times larger than the information in it. Test: `apps/hub/test/e2e.test.ts`, "MCP: a list of 33 strains stays compact" (fails before the change). |
| **Check** | MCP results are compact JSON (no indentation; null, empty text and empty lists left out; `ancestry` as nested ids and names; `parentIds` and `sativaPercent` left out of strain views because `ancestry` and `genetics` carry them); 33 strains stay within 4 KB; in `nerv chat "quali genetiche ho?"` lists all strains. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: Owner check passed 2026-11-27 about 09:30 CET on NERV-01 (runs 556b518a+; Calvary hub abaa053 after the compact-MCP fix and the removal, with a backup, of the repeated importer note from all 33 strains; grover_strains now 5,188 characters). nerv chat "quali genetiche ho?" called grover.grover_strains (grant, Sync Ratio 100%) and answered in Italian grouping 32 strains by sativa/indica/balanced (Haze, Amnesia Haze, Brain Damage, Skunk #1, Cheese; about 19 balanced incl. Northern Lights #5 x Haze; Acapulco, Afgani, Hawaii 93, KC36, Mango 2001, Northern Lights #5, Frosted Guava, Lava Cake); nothing cut off, no incomplete note, no refusal; the 33rd strain is the placeholder Unknown (old record), reasonably omitted. Sortie 606e811f-9650-4359-a6de-4cdf5843a0d1. Fix: #74 merged on green CI. Live note cleanup on Calvary via the hub API, backup ~/grover-backups/hub-before-notes-20261127-0924.sqlite. Owner check passed 2026-11-27; see the close command.

**Live data change (2026-11-27, Calvary hub, via the hub API, with the owner's OK):** the importer had put the same note "Imported from the old Grover (sativa % as recorded there)." on all 33 strains, which cost bytes in every result; it was removed from all 33. Backup first: `~/grover-backups/hub-before-notes-20261127-0924.sqlite`. `grover_strains` is now 5,188 characters (compact-MCP fix in B-017-T01, hub at abaa053).

**Done (B-017-T01):** one serializer (`text` in `apps/hub/src/mcp.ts`) for every MCP result, and one `strainView` for `grover_plants` and `grover_strains`.

**Owner check (B-017-T02), after the hub is updated (bundle over SSH, `npm run build`, restart: README, "Updating the hub on a Raspberry Pi"):**
```
nerv chat "quali genetiche ho?"
# expect: a reply listing all the strains, none cut off
```

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Found by the owner 2026-11-27. [#74](https://github.com/voidbrain/Grover/pull/74). Code: `apps/hub/src/mcp.ts`. Related: 🪴 grover:F-012; 𖣂 nerv:B-176. |
| Opened | 2026-11-27 |
| Verification | Owner ran `nerv chat "quali genetiche ho?"` on NERV-01 (runs 556b518a+) 2026-11-27 about 09:30 CET: all strains listed, sortie 606e811f-9650-4359-a6de-4cdf5843a0d1. |
| Reviewed | 2026-11-27 |

</details>

---

### F-012

**Plants and strains: origin, generation, breeder, ancestry**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-11-27: The remaining closing check passed 2026-11-27: nerv chat "quali genetiche ho?" on NERV-01 (runs 556b518a+; Calvary hub abaa053) read the strains over MCP (grover.grover_strains, granted) and answered in Italian, 32 of 33 strains grouped by sativa/indica/balanced, nothing cut off (B-017, nerv:B-176), sortie 606e811f-9650-4359-a6de-4cdf5843a0d1. Pots stay unassigned until the owner sets up rooms and pots: setup, not part of this check. #65 and #67 merged on green CI.

| | |
|---|---|
| **Issue** | The rebuild dropped the plant records of the old Grover (tables `grover_plants`, `grover_strains`, `grover_companies` at tag `legacy-v1`). The owner needs each plant's origin: strain, breeder, generation (0 from seed, 1 first cutting, 2 cutting of a cutting…) and the plant it was cut from, which pot it is in, its dates; and each strain's breeder, ancestry (parent strains), indica/sativa split, THC (and CBD) when known. Example from the owner, 2026-11-24: Northern Lights #5 x Haze, generation 2, in pot 3; legacy: Sensi Seeds, parents Northern Lights #5 and Haze, 50 % sativa. |
| **Reproduce** | `git show legacy-v1:Documentation/MYSQL-DB/Sql_backup_2024_07_25.sql`, tables above; the new hub has no plants. |
| **Check** | Breeders, strains (parents, sativa %, THC/CBD %, flowering days, notes) and plants (strain, breeder, generation, mother plant, pot, dates, yield, notes) can be added and edited in Setup; a pot card shows its plant; the legacy strains, breeders and plants import once (`npm run hub -- import-legacy`) without guessing pots; NERV can read them (MCP); tests cover the schemas, the import and the API. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-11-27: The remaining closing check passed 2026-11-27: nerv chat "quali genetiche ho?" on NERV-01 (runs 556b518a+; Calvary hub abaa053) read the strains over MCP (grover.grover_strains, granted) and answered in Italian, 32 of 33 strains grouped by sativa/indica/balanced, nothing cut off (B-017, nerv:B-176), sortie 606e811f-9650-4359-a6de-4cdf5843a0d1. Pots stay unassigned until the owner sets up rooms and pots: setup, not part of this check. #65 and #67 merged on green CI. 2026-11-26 (after #65 merged on green CI): the record stays Implemented until the hub on Calvary runs a build with `grover_strains` and NERV answers "quali genetiche ho?" through it. 2026-11-26: F-012-T02 done on the Calvary hub (`/var/lib/grover/hub.sqlite`, hub at 3ac705a), by an agent over SSH with the owner's OK: backup first (`hub-before-import-20261126-2140.sqlite`), then `npm run hub -- import-legacy` on the legacy-v1 dump: "6 breeders, 33 strains, 16 plants". The owner then added plant NL5xHaze in Setup: strain northern-lights-5-x-haze, Sensi Seeds, generation 0 (the owner's deliberate choice, not the generation 2 the step planned) and no pot, because the hub has no rooms or pots configured yet. A read-only MCP call of `grover_plants` on the hub the same day returned the 17 plants with strains and breeders. F-012-T03, findings: (1) old strain id 20, named '–' in the dump (a placeholder), was imported with id `item` (the slug fallback); plants legacy-1 and legacy-4 use it, with old breeder id 89 unknown. Fixed for future imports: a name with no letters or digits now gets `legacy-strain-<old id>` / `legacy-breeder-<old id>` (test committed failing first). The rows already on the hub: [B-013](#b-013). (2) legacy-8 (Dos Si Dos 33) has bloom 2022-04-01 before its start 2022-06-04: that is what the old record says; kept as imported, no dates invented; the owner's answer is asked in B-013. (3) NERV could read plants over MCP (`grover_plants`) but not strains no plant grows (27 of the 33 imported): new read-only tool `grover_strains` (breeder, genetics, ancestry, plant ids), and both descriptions carry the owner's Italian phrasings ("quali piante ho?", "che genetica è nel vaso 3?", "quali genetiche ho?"); the e2e MCP test pins both. `grover_strains` reaches Calvary with the next hub update. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-012-T01, F-012-T02, F-012-T03. Requested 2026-11-24; built the same day on `feat/f012-plants`. Breeders, strains (parents, sativa %, THC/CBD, flowering, autoflower, notes with sources) and plants (strain, breeder, generation, mother, pot, medium, dates, yield) in contracts, migration 4, store, API, MCP (`grover_plants`) and the client (Plants and strains page; the pot card names its plant). Importer: dry run on the real dump 2026-11-24 gave 6 breeders, 33 strains, 16 plants; Northern Lights #5 x Haze with parents Northern Lights #5 and Haze, its seed plant (Sensi Seeds, 2021-11-05 → 2022-04-01) as generation 0; no pots (old ids do not map). Strain figures checked online the same day: Sensi Seeds lists 70 % sativa / 30 % indica and 65-75 days flowering (the old record says 50 %); Sensi publishes no THC, retailers say about 20 % (Zamnesia, Cannapot; Leafly 19 %). The demo seed carries this example in pot 3 (generation 2, its mother, the seed plant). Checks: 11 new backend tests (plants, legacy incl. truncated dumps and id collisions, API incl. unknown references and ancestry loops), 2 client tests, build, lint; dev smoke of the page, snapshot and MCP tool. An independent review of #18 found nothing blocking; its seven minor points were fixed the same day (parser bounds, dumps without column lists, id collisions, a doc contradiction, 400 for unknown references, the import message, the mother list on strain change). Remaining: the owner imports the real records and enters the generation-2 plant in pot 3 on the deployed hub.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#18](https://github.com/voidbrain/Grover/pull/18); [#30](https://github.com/voidbrain/Grover/pull/30); owner's import 2026-11-26 (F-012-T02); [#65](https://github.com/voidbrain/Grover/pull/65) (CI 45894638239 green); [#67](https://github.com/voidbrain/Grover/pull/67) (CI 45895675518 green) |
| Opened | 2026-11-24 |
| Verification | 2026-11-24: PR CI green on #18; the first main run after merge (448a499) failed in the e2e read test (a race with scheduled reads, fixed in the test by #19, 789002c); main green since bc36108. 2026-11-26: the import on the Calvary hub (F-012-T02, see the closure evidence above), and a read-only `grover_plants` MCP call there returned its 17 plants; `grover_strains` (#65 CI 45894638239 green) awaits Calvary hub update and NERV check. 2026-11-27: the owner ran `nerv chat "quali genetiche ho?"` on NERV-01 (runs 556b518a+; Calvary hub abaa053): NERV read the strains over MCP (`grover.grover_strains`, granted) and answered in Italian, 32 of 33 strains grouped by sativa/indica/balanced (the 33rd is the placeholder "Unknown (old record)"), sortie 606e811f-9650-4359-a6de-4cdf5843a0d1; see B-017 and nerv:B-176. Pots are unassigned: the hub has no rooms or pots yet, the owner's later setup, not part of this check (the pot card showing its plant is covered by the client tests). |
| Reviewed | 2026-11-27 |

</details>

---

<a id="archive-week-2026-11-30"></a>
## Closed 2026-12-05

### B-009

**Eight Dependabot PRs from 2021 to 2023 still open against the removed v1 tree**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: Owner approved 2026-12-05 in the NERV chat (PR #84). PRs #3 and #8 to #14 were closed on 2026-11-25 from the owner's account, each with a comment naming B-009; their two remaining branches were deleted on 2026-12-05; gh pr list shows no v1 Dependabot PR and no dependabot branch remains.

| | |
|---|---|
| **Issue** | PRs #3, #8, #9, #10, #11, #12, #13 and #14 (Dependabot, 2021-08 to 2023-03) bump packages of the v1 app, whose files the v2 rebuild removed (`0762df1`). Each keeps a `dependabot/npm_and_yarn/*` branch. They cannot be merged meaningfully, show up in every open-PR listing and in `gh pr list`, and the last Dependabot security job (2026-11-24, run 45425982568) failed on the removed `/CLIENT-ANGULAR/redneck` directory. All 41 Dependabot alerts are fixed; Dependabot security updates stay enabled for the current tree. Found by the delivery audit of 2026-11-25. |
| **Reproduce** | `gh pr list -R voidbrain/Grover --state open`: eight Dependabot PRs on the v1 paths. |
| **Check** | The owner decided; if approved, the eight PRs are closed with a comment naming this record and their branches deleted; `gh pr list` shows no v1 Dependabot PR. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: Owner approved 2026-12-05 in the NERV chat (PR #84). PRs #3 and #8 to #14 were closed on 2026-11-25 from the owner's account, each with a comment naming B-009; their two remaining branches were deleted on 2026-12-05; gh pr list shows no v1 Dependabot PR and no dependabot branch remains. 2026-11-25: step plan proposed by the delivery audit ([report](../audits/2026-11-25-delivery.md)). Closing PRs and deleting branches the agent did not create is ask-first (AGENTS.md): B-009-T01 is the owner's decision.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#37](https://github.com/voidbrain/Grover/pull/37) |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-11-25 |

</details>

---

### F-011

**Feed cycle per pot: supply tanks, mixing tank, pot pumps**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: agent try F-011-T02 on the dev stack 2026-12-05 (#85); its finding B-018 fixed in #97, merged on green CI; F-011-T03 recorded the try (#104).

| | |
|---|---|
| **Issue** | The owner's rig, confirmed 2026-11-24: per tent (room), lights, fan and air temperature on schedules. Six supply tanks (water, grow, micro, bloom, ripen, pH down), each with a level sensor and a pump into one mixing tank (with its own level). Per pot: a transfer pump from the mixing tank, a recirculation pump (closed loop), a level sensor, and pH/EC probes (to start, one pair may serve all pots). A feed mixes one pot's dose (by phase, adjusted by that pot's EC and pH) in the mixing tank and moves it to the pot. Before running: supply tanks must have enough, the mixing tank must be empty, the pot must be able to take the batch. Low tanks are notified. Ripen is used alone at the end, then a plain-water flush phase. Grover today doses into one reservoir and has no feed cycle. |
| **Reproduce** | `npm run dev`: there is no way to feed a pot; the dose suggestion corrects a single reservoir. |
| **Check** | A feed for a pot runs end to end on the simulated rig (water, nutrients, pH down into the mixing tank, settle, transfer until the mixing tank is empty or the pot is full); it is refused with a reason (and an alert) when a supply tank is low, the mixing tank is not empty or the pot cannot take the batch; a low pot level or out-of-range pot EC/pH starts one automatically when the tent's auto-feed is on; the agent aborts and switches everything off on stop, mode change or a failed check; tests cover the planner, the agent run and the hub-agent join. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: agent try F-011-T02 on the dev stack 2026-12-05 (#85); its finding B-018 fixed in #97, merged on green CI; F-011-T03 recorded the try (#104). 2026-12-05: F-011-T02 closed: the agent tried a feed on the simulated rig (preview, feed steps, supply level falling, second feed blocked, Stop all switching everything off); one wording finding, B-018. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-011-T01, F-011-T02, F-011-T03. Built 2026-11-24 on `feat/f011-feed-cycle` (stacked on #16). Contracts: tank roles on level probes, alert thresholds, pot volumes, tent feed and tap-water settings, `planFeed` (owner's rule, 2026-11-24: nutrients to reach the target EC after dilution, then pH down for the pH they cause; water by level and EC, in portions between additives) and `feedReason`, a dosing model that separates dilution, nutrient pH rise and pH down, protocol v2 with the `feed` command and event; the default calendar now has ripen alone and a Flush phase. Hub: `Feeder` (plan, start, one per tent, auto-feed with cooldown, learning from feeds) replaces the single-reservoir `Control`; `Alerts` (thresholds, feeds, agents); migration 2. Agent: `FeedRunner`; the mock driver simulates the whole rig. Client: dashboard per tent with alerts, tanks and pot cards (readings, last feed, preview, Feed now); setup fields for tank roles, alerts, pot volumes and feed settings. Checks: 46 backend tests (16 contracts incl. 7 planner cases and a model-recovery case, 6 agent feed runs on the simulated rig, e2e feed end to end, low-tank abort with alerts, auto-feed and cooldown, one feed per tent), 13 client tests, typecheck, lint, build; dev stack smoke on 2026-11-24: preview, feed started, a second feed refused, Stop all aborted the running feed. Not done: pages seen in a browser, anything on the real rig (F-003). Closes when CI passes and the owner has tried it.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#17](https://github.com/voidbrain/Grover/pull/17) (stacked on #16); [#30](https://github.com/voidbrain/Grover/pull/30); [#85](https://github.com/voidbrain/Grover/pull/85) |
| Opened | 2026-11-24 |
| Verification | Human (agent try in place of the owner's, #83): F-011-T02 on the dev stack (npm run dev, mock drivers, Chrome on 127.0.0.1) 2026-12-05: preview, feed steps, supply level falling, second feed prevented, Stop all switching everything off; finding B-018 fixed in #97. Unit/integration: PR CI green on #17 and on main after merge (a5cf6e3), 2026-11-24. Real rig: not run (F-003). |
| Reviewed | 2026-11-24 |

</details>

---

### F-006

**Set-up screens in the client**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: agent try F-006-T02 on the dev stack 2026-12-05 (#86); its finding B-019 fixed in #100, merged on green CI; F-006-T03 recorded the try (#104).

| | |
|---|---|
| **Issue** | Everything except daily operation is set up through the HTTP API with curl; the client has no way to add or edit a room, probe, actuator, schedule or calendar. |
| **Reproduce** | Open the dashboard: there is no edit or add control. |
| **Check** | Each entity can be created, edited and deleted from the client with validation messages from the contracts schemas; the owner has tried a full set-up in a browser. (A browser test is F-009.) |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: agent try F-006-T02 on the dev stack 2026-12-05 (#86); its finding B-019 fixed in #100, merged on green CI; F-006-T03 recorded the try (#104). 2026-12-05: F-006-T02 closed: the agent tried the Setup pages (probe add, rename, delete, empty-name message; calendar change saved and put back); the calendar's invalid-range message is raw schema text away from its field, B-019. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-006-T01, F-006-T02, F-006-T03. Built 2026-11-24 on `feat/f006-setup-screens` (stacked on #15): Setup overview (rooms, calendars, agent registration with a one-time token, rotate, remove), room page (room form, pots, probes, actuators, schedules with inline editors), calendar editor (phases, doses, ranges). Signal Forms with field messages, contracts schemas checked before sending. Hub: deleting a probe or actuator deletes its schedules; 409 for a calendar in use or an agent already running a room; token rotation drops the agent's connection; `DELETE /api/agents/<id>`. Checks: 5 hub tests (`apps/hub/test/setup.test.ts`), 8 client tests (draft round-trips for every binding and rule, the probe editor's PUT body and its refusal without a name), build, lint, and the dev stack served `/setup`, `/setup/rooms/grow-1`, `/setup/calendars/default`. Not done: looking at the pages in a browser (no browser here) and a browser test (F-009). Closes when CI passes and the owner has tried it.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#16](https://github.com/voidbrain/Grover/pull/16) (stacked on #15); [#30](https://github.com/voidbrain/Grover/pull/30); [#86](https://github.com/voidbrain/Grover/pull/86) |
| Opened | 2026-11-24 |
| Verification | Human (agent try in place of the owner's, #83): F-006-T02 on the dev stack (npm run dev, Chrome on 127.0.0.1) 2026-12-05: probe add, rename, delete, empty-name message, calendar change saved and put back; finding B-019 fixed in #100. Unit/integration: PR CI green on #16 and on main after merge (1f80ff5), 2026-11-24. Browser test: F-009. |
| Reviewed | 2026-11-24 |

</details>

---

### F-007

**Lights follow the grow calendar; Switch to bloom**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: agent try F-007-T02 on the dev stack 2026-12-05 (#87), no finding; F-007-T03 recorded the try (#104).

| | |
|---|---|
| **Issue** | Each phase has `lightHours` (18 in veg, 12 in bloom) but nothing reads them: the light runs on a fixed schedule edited by hand. Agreed with the owner on 2026-11-24: the light window follows the calendar from a chosen start time; with staggered pots the tent's one light follows the most advanced plant, or a plant the owner picks; a Switch to bloom button (and Start flush) records the date on the plant, which moves its phase and, when it is the one the light follows, the light. |
| **Reproduce** | Seed the demo tent (`npm run dev`) and move `calendarStart` back past day 42: the phase reads "Early bloom" but the light window stays 06:00–00:00. |
| **Check** | With the tent set to follow the calendar, the agent receives a light window of the followed phase's hours from the chosen start, and the window changes (without a manual edit) when that plant switches to bloom; the most advanced plant is followed by default, a picked plant when set; a phase with 0 light hours keeps the light off; with the tent on its own schedules nothing changes; Switch to bloom and Start flush record today's date; tests cover the choice, the window, the agent and the button. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: agent try F-007-T02 on the dev stack 2026-12-05 (#87), no finding; F-007-T03 recorded the try (#104). 2026-12-05: F-007-T02 closed: the agent tried Switch to bloom and Start flush: the light line moved from 18 h veg to 12 h Early bloom, then Flush, at once; no finding. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-007-T01, F-007-T02, F-007-T03. Built 2026-11-24 on `feat/f007-light-calendar`: tent settings `lightFrom`, `lightStart`, `lightPlantId` (migration 5), `chooseLightPhase` and `lightRule` (contracts), `Lights` on the hub rewriting the light's rule in the agent config, a `dark` schedule rule on the agent, configs re-sent every 10 minutes and after plant changes, Switch to bloom / Start flush (HTTP, MCP, pot card), the light line on the dashboard and the settings in the tent form. The demo tent follows the calendar. Also: the tent calendar's start date must be YYYY-MM-DD (migration 5 trims stored ones). Checks: 7 new tests (lighting, lights, agent dark rule), 94 backend and 15 client tests, build, lint; dev smoke: Switch to bloom moved the light from 06:00-00:00 to 06:00-18:00 and the agent received it within a second. An independent review (2026-11-24) found no blocker; fixed the same day with tests: dark is held on every tick (a light switched on by hand in a 0-hour phase went on staying on), protocol version 3 for the `dark` rule, an e2e case for Switch to bloom reaching the agent, distinct light schedule ids, the dashboard saying when the calendar has nothing to follow, `dark` kept when a schedule is edited, unreadable calendar dates cleared by migration 5. Closes when CI passes and the owner has tried it.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#20](https://github.com/voidbrain/Grover/pull/20); [#30](https://github.com/voidbrain/Grover/pull/30); [#87](https://github.com/voidbrain/Grover/pull/87) |
| Opened | 2026-11-24 |
| Verification | Human (agent try in place of the owner's, #83): F-007-T02 on the dev stack (npm run dev, Chrome on 127.0.0.1) 2026-12-05: Switch to bloom moved the light line from 18 h veg to 12 h Early bloom, then Start flush to Flush, at once; no finding. Unit/integration: PR CI green on #20 and on main after merge (9400372), 2026-11-24. Real rig: not run (F-003). |
| Reviewed | 2026-11-24 |

</details>

---

### F-013

**Plant cycle: nursery, cuttings, harvest, a plant per pot, phase per plant**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: agent try F-013-T02 on the dev stack 2026-12-05 (#88), no finding; F-013-T03 recorded the try (#104).

| | |
|---|---|
| **Issue** | The owner's cycle (2026-11-24): every plant (g0 from seed, or a cutting) starts elsewhere, not connected to the agent, then is placed in a free pot of the tent. When a plant in the tent is about to flower, cuttings are taken: they become the next generation, rooted elsewhere; when a plant in the tent is harvested, one of them takes its pot. A mother and its cuttings are never in the tent together. Pots can be staggered, so each pot's feed must follow its own plant's age and bloom date, not one tent calendar. Generations are finite: warn above 5. Today: no "take cuttings", "harvest" or "place in pot" actions, two growing plants can share a pot, and every pot is fed by the tent's calendar. |
| **Reproduce** | `npm run dev`: recording cuttings or a harvest means editing plants one by one; feeding pot 3 uses the tent's day count whatever its plant's age. |
| **Check** | Take cuttings creates N plants (next generation, that plant as mother, same strain and breeder, no pot, started today) and warns above generation 5; Harvest records the date (and yield) and frees the pot; Place in pot puts a nursery plant into a free pot and is refused for an occupied pot; a pot holds at most one growing plant; each pot's phase (and so its feed and target ranges) comes from its plant's start, bloom and flush dates, the tent calendar only when the pot has no growing plant or its plant has no (or a future) start date; the nursery is listed with age; tests cover the phase rule, the actions and the per-pot feed. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: agent try F-013-T02 on the dev stack 2026-12-05 (#88), no finding; F-013-T03 recorded the try (#104). 2026-12-05: F-013-T02 closed: the agent tried the plant cycle (two cuttings of the next generation, harvest freeing the pot, a cutting placed, a second plant refused in an occupied pot); no finding. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-013-T01, F-013-T02, F-013-T03. Requested 2026-11-24, built the same day on `feat/f013-plant-cycle`: `phaseForPlant` (contracts), `PlantCycle` (take cuttings, harvest, place) with HTTP and MCP, one growing plant per pot, the Feeder feeding each pot for its plant's phase (`potPhase`, also in the snapshot), the dashboard pot card (actions, its phase) and the plants page (In the tent, Growing elsewhere, Harvested). Checks: 5 new backend tests (phase per plant; cuttings, warning past 5, one per pot, harvest and place, staggered pots fed for their own phase), the existing test that put a second plant in pot 3 moved to pot 4 on purpose, 83 backend and 15 client tests, build, lint; dev smoke: cuttings, harvest, place, per-pot phases. The tent's light stays one schedule (F-007). An independent review (2026-11-24) found a hang in Take cuttings with long strain names (a blocker), duplicate cutting numbers, a wrong fallback when flushing without a flush phase, UTC instead of the grow's time zone, future harvest dates and doc gaps; all fixed the same day with tests (`plant-cycle.test.ts`, `plants.test.ts`). Before deploying on the real rig: record the bloom date of any plant already flowering. Closes when CI passes and the owner has tried it.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#19](https://github.com/voidbrain/Grover/pull/19); [#30](https://github.com/voidbrain/Grover/pull/30); [#88](https://github.com/voidbrain/Grover/pull/88) |
| Opened | 2026-11-24 |
| Verification | Human (agent try in place of the owner's, #83): F-013-T02 on the dev stack (npm run dev, Chrome on 127.0.0.1) 2026-12-05: two cuttings of the next generation, harvest freeing the pot, a cutting placed, a second plant refused in an occupied pot; no finding. Unit/integration: PR CI green on #19 and on main after merge (bc36108), 2026-11-24. |
| Reviewed | 2026-11-24 |

</details>

---

### B-018

**A feed stopped with Stop all says 'feed stopped, stopped with Stop all'**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: fix #97 merged on green PR CI (58e93e0); Test: apps/hub/test/e2e.test.ts, Stop all ends the feed, committed first.

| | |
|---|---|
| **Issue** | Found 2026-12-05 by the agent's try F-011-T02 on the dev stack: after Stop all during a feed, the room banner reads 'Pot 1: feed stopped, stopped with Stop all. Everything was switched off; check the mixing tank.' and the pot card 'feed stopped 0s ago: stopped with Stop all'. The word 'stopped' is said twice. |
| **Reproduce** | npm run dev, pot 1 Feed now, then Stop all: read the banner under the room header. |
| **Check** | The banner says it once, for example 'Pot 1: feed stopped with Stop all. Everything was switched off; check the mixing tank.'; a client test pins the text. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: fix #97 merged on green PR CI (58e93e0); Test: apps/hub/test/e2e.test.ts, Stop all ends the feed, committed first. 2026-12-05: B-018-T01 implemented: the agent's Stop all reason is 'Stop all was used', so the banner reads 'Pot 1: feed stopped, Stop all was used. Everything was switched off; check the mixing tank.' Test: apps/hub/test/e2e.test.ts (Stop all ends the feed), committed first. Closes on merge with green CI. 2026-12-05: recorded from F-011-T02 (agent try on the dev stack); next B-018-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | F-011-T02 try, 2026-12-05; [#85](https://github.com/voidbrain/Grover/pull/85); Test: apps/hub/test/e2e.test.ts, 'Stop all ends the feed with everything off'; [#97](https://github.com/voidbrain/Grover/pull/97) |
| Opened | 2026-12-05 |
| Verification | Unit/integration 2026-12-05: hub+agent e2e test pins the Stop all feed message and the feed:pot-4 alert text (#97, PR CI green). Browser: not looked at; the client shows the hub text as is. |
| Reviewed | 2026-12-05 |

</details>

---

### B-019

**The calendar editor shows an invalid range as raw schema text below the phases, not next to the field**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: fix #100 merged on green PR CI (c1d8f59); Test: apps/client/src/app/setup/calendar-setup.spec.ts, committed first.

| | |
|---|---|
| **Issue** | Found 2026-12-05 by the agent's try F-006-T02 on the dev stack: in Setup → Default photoperiod, an EC range whose minimum is above its maximum is refused (nothing saved) but the message is 'phases.0.ec: min must be <= max', in one box under the last phase. docs/acceptance/dev-stack.md expects a message next to the field, as the probe form does ('Give it a name'). |
| **Reproduce** | npm run dev, Setup → Default photoperiod, set Seedling EC minimum to 2 (maximum 1.2), Save calendar. |
| **Check** | The message sits next to the range it names, in plain words (for example 'EC: the lowest value is above the highest'), for every range (EC, pH, water temperature, level); a client test pins it. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: fix #100 merged on green PR CI (c1d8f59); Test: apps/client/src/app/setup/calendar-setup.spec.ts, committed first. 2026-12-05: B-019-T01 implemented: each target range is checked in the form and 'The minimum is above the maximum' shows under that range; nothing is saved. Test: apps/client/src/app/setup/calendar-setup.spec.ts, committed first. Closes on merge with green CI. 2026-12-05: recorded from F-006-T02 (agent try on the dev stack); next B-019-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | F-006-T02 try, 2026-12-05; [#86](https://github.com/voidbrain/Grover/pull/86); Test: apps/client/src/app/setup/calendar-setup.spec.ts; [#100](https://github.com/voidbrain/Grover/pull/100) |
| Opened | 2026-12-05 |
| Verification | Unit/integration 2026-12-05: calendar-setup.spec.ts, one case per range (EC, pH, water, level): message under that range, no schema text, no PUT (#100, PR CI green). Browser: not looked at. |
| Reviewed | 2026-12-05 |

</details>

---

### B-022

**The agent test 'a feed mixes, settles and empties the mixing tank into the pot' failed once locally**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: fix #98 merged on green PR CI (2225d99); No test: the defect was in the test itself, reproduced on mocked time ('mix left: 0.20999999999999996').

| | |
|---|---|
| **Issue** | Found 2026-12-05 by the agent during B-012-T01: one `npm test` run on this Mac (Node 24.19.0) failed apps/agent/test/feed.test.ts:89, 'a feed mixes, settles and empties the mixing tank into the pot' (322 ms); the next run passed with no change. The failure text was overwritten by the rerun, so the failing assertion is unknown. The test runs a real FeedRunner with timers on a simulated rig, so a timing margin is the likely cause. |
| **Reproduce** | Run `node --test apps/agent/test/feed.test.ts` in a loop (for example 50 times) and keep the first failure's output. |
| **Check** | The cause is found from a kept failure and fixed so the test is deterministic (fake timers or an awaited condition, not a longer wait); 50 runs in a row pass. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: fix #98 merged on green PR CI (2225d99); No test: the defect was in the test itself, reproduced on mocked time ('mix left: 0.20999999999999996'). 2026-12-05: B-022-T01 implemented: not reproduced in 220 wall-time runs (50 alone, 170 under load); cause found by reading and reproduced on mocked time: a slow transfer slice leaves 0.21 L, which the probe reads as 1.0 cm (empty), and the test wanted at most 0.2 L ('mix left: 0.20999999999999996'). The test now runs on mocked time, so pumps move exactly their planned volume; assertions unchanged; 130 runs after the fix, 0 failures. Closes on merge with green CI. 2026-12-05: recorded during B-012-T01 (a local npm test run); next B-022-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | B-012-T01 local test run, 2026-12-05; [#94](https://github.com/voidbrain/Grover/pull/94); No test: the defect is in the test itself; a deterministic reproduction on mocked time (151 ms water step, 28 ms slices) failed with 'mix left: 0.20999999999999996', and 130 runs after the fix passed; [#98](https://github.com/voidbrain/Grover/pull/98) |
| Opened | 2026-12-05 |
| Verification | Unit/integration 2026-12-05: feed.test.ts on mocked time, 130 runs after the fix (50 alone, 80 under load) with 0 failures; 220 wall-time runs before it did not reproduce; PR CI green on #98. |
| Reviewed | 2026-12-05 |

</details>

---

### B-020

**The plant page log lists one day's events out of order**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: fix #101 merged on green PR CI (969c670); Test: apps/client/src/app/plant/plant-page.spec.ts, B-020 case, committed first.

| | |
|---|---|
| **Issue** | Found 2026-12-05 by the agent's try F-014-T02 on the dev stack: after Switch to bloom, Start flush and Harvest on the same day, the log of NL5xHaze gen 2 reads 'Phase: Flush', 'Switched to bloom', 'Flush started', 'Harvested' (all 2026-12-05), in neither time order: the newest event (Harvested) is last and the phase change comes before the action that caused it. |
| **Reproduce** | npm run dev; on pot 3 press Switch to bloom, Start flush, then Harvest; open /plants/nl5h-gen2 and read the Log. |
| **Check** | Log entries are in one time order (the page's chosen direction) within a day too, by the event's time, with a phase entry after the action that started it; a hub or client test pins it with invented events on one day. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: fix #101 merged on green PR CI (969c670); Test: apps/client/src/app/plant/plant-page.spec.ts, B-020 case, committed first. 2026-12-05: B-020-T01 implemented: entries of one day are ordered by when they happen (placed, bloom, flush, the phase they start, harvest), newest first like the rest of the log. Test: apps/client/src/app/plant/plant-page.spec.ts (B-020 case), committed first. Closes on merge with green CI. 2026-12-05: recorded from F-014-T02 (agent try on the dev stack); next B-020-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | F-014-T02 try, 2026-12-05; [#90](https://github.com/voidbrain/Grover/pull/90); Test: apps/client/src/app/plant/plant-page.spec.ts, B-020 case; [#101](https://github.com/voidbrain/Grover/pull/101) |
| Opened | 2026-12-05 |
| Verification | Unit/integration 2026-12-05: plant-page.spec.ts orders one day's entries Harvested, Phase: Flush, Flush started, Switched to bloom (#101, PR CI green). Browser: not looked at. |
| Reviewed | 2026-12-05 |

</details>

---

### B-021

**The plant page's EC chart axis goes below zero**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: fix #102 merged on green PR CI (03ecf61); Test: apps/client/src/app/plant/plant-page.spec.ts, B-021 case, committed first.

| | |
|---|---|
| **Issue** | Found 2026-12-05 by the agent's try F-014-T02 on the dev stack: on /plants/nl5h-gen2 the EC chart's lowest axis value is -0.14 (From Start) or -0.10 (Last Month). EC cannot be negative; the padding around the phase band pushes the axis under zero. |
| **Reproduce** | npm run dev; open /plants/nl5h-gen2 (with the flush phase, band 0–0.6) and read the EC axis on From Start. |
| **Check** | An axis for a value that cannot be negative (EC, level, water temperature in this rig) starts at 0 or above; a client test pins it with a band starting at 0. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: fix #102 merged on green PR CI (03ecf61); Test: apps/client/src/app/plant/plant-page.spec.ts, B-021 case, committed first. 2026-12-05: B-021-T01 implemented: each plant chart's y axis keeps bricks' padding but starts no lower than the probe kind's lowest value (0 for level, EC, pH, water temperature). Test: apps/client/src/app/plant/plant-page.spec.ts (B-021 case), committed first. Closes on merge with green CI. 2026-12-05: recorded from F-014-T02 (agent try on the dev stack); next B-021-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | F-014-T02 try, 2026-12-05; [#90](https://github.com/voidbrain/Grover/pull/90); Test: apps/client/src/app/plant/plant-page.spec.ts, B-021 case; [#102](https://github.com/voidbrain/Grover/pull/102) |
| Opened | 2026-12-05 |
| Verification | Unit/integration 2026-12-05: plant-page.spec.ts, bands 0-0.6 on all four charts give no y label below 0 (#102, PR CI green). Browser: not looked at. |
| Reviewed | 2026-12-05 |

</details>

---

### B-012

**The hub republishes every agent config every 10 minutes, and DESIGN.md says it does not; four API routes are documented nowhere**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: T01 #91 (config-refresh.test.ts pins the 10-minute resend) and T02 #103 (DESIGN Protocol and HTTP API) merged on green PR CI (87c13fe).

| | |
|---|---|
| **Issue** | Found by the coordinator's hidden-code sweep, 2026-11-26 ([page](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-hidden-code.md)); owner decision in chat 2026-11-26: "2 ok". `apps/hub/src/hub.ts:63` runs `setInterval(() => agents.publishAllConfigs(), 10 * 60_000)`, while `docs/DESIGN.md:60` says the config topic is "Republished on every connect and setup change". The code comment says why: phases move with the days, so a light following the calendar changes on its own (F-007, commit `fed6e9f`, 2026-11-24; the F-007 record says "configs re-sent every 10 minutes and after plant changes"). So the job is deliberate and F-007 documents it; DESIGN.md was not updated. Open question: whether the 10-minute resend is also needed for recovery after a lost retained message or a restarted broker. Separately, `/api/actuations`, `/api/faults`, `/api/feeds` and `/api/health` (`apps/hub/src/http.ts`) are typed in `packages/contracts/src/api.ts` but listed in no document: DESIGN draws "HTTP /api" as one box. |
| **Reproduce** | Read `apps/hub/src/hub.ts` lines 61-64 against `docs/DESIGN.md` line 60; `grep -n "/api/actuations\|/api/faults\|/api/feeds\|/api/health" docs/DESIGN.md` finds nothing. |
| **Check** | The behaviour DESIGN states is the behaviour the code has, and a test pins it (the periodic resend, with fake timers, republishes every config once per interval and an unchanged config changes nothing on the agent; or, if the resend is dropped, the calendar-driven light change still reaches the agent by another path); DESIGN's Protocol section says when the config is republished and why; the four routes are listed in DESIGN with their query parameters and response types. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: T01 #91 (config-refresh.test.ts pins the 10-minute resend) and T02 #103 (DESIGN Protocol and HTTP API) merged on green PR CI (87c13fe). 2026-12-05: B-012-T02 implemented: DESIGN.md Protocol says when and why the config is republished (connect, setup or plant change, every 10 minutes for the calendar; recovery is the republish on connect), and a new HTTP API section lists every route in http.ts with query parameters and answer types. Closes on merge with green CI. 2026-12-05: B-012-T01 implemented: keep the 10-minute resend as the calendar tick (F-007, fed6e9f); recovery is the republish on connect, since the broker lives in the hub; apps/hub/test/config-refresh.test.ts pins the interval. Next B-012-T02 (DESIGN.md). 2026-11-26: opened, planning only (no code changed). First read for B-012-T01: `git log -S publishAllConfigs -- apps/hub/src/hub.ts` finds a single commit, `fed6e9f` (F-007), so the history is known; what remains is the decision (keep the resend as the calendar tick, and say whether it also serves as recovery) and its failing-first test.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#57](https://github.com/voidbrain/Grover/pull/57) (plan, green CI); owner decision 2026-11-26 "2 ok"; [#91](https://github.com/voidbrain/Grover/pull/91); [#103](https://github.com/voidbrain/Grover/pull/103) |
| Opened | 2026-11-26 |
| Verification | Unit/integration 2026-12-05: apps/hub/test/config-refresh.test.ts (#91). Documentation 2026-12-05: DESIGN.md Protocol and the HTTP API table checked route by route against apps/hub/src/http.ts (#103). |
| Reviewed | 2026-11-27 |

</details>

---

### F-016

**Schedules by day of week, weekends apart**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-05: agent try F-016-T02 on the dev stack 2026-12-05 (#89), no finding; F-016-T03 recorded the try.

| | |
|---|---|
| **Issue** | Schedule rules (window, every, at, dark) repeat the same every day. The old app (tag `legacy-v1`, `detail-panel/schedule-panel`) had a schedule per weekday with weekends shown apart. Requested by the owner on 2026-11-24. |
| **Reproduce** | `npm run dev`, Setup → a tent → Schedules: a rule cannot be limited to some days. |
| **Check** | A schedule rule can name the weekdays it runs on (default every day); the agent applies it in the tent's time zone, also offline; the schedule editor picks days with a weekdays/weekend shortcut and shows the week with weekends apart; light rules from the grow calendar stay daily. `PROTOCOL_VERSION` bumped if the rule shape changes; tests in contracts (which days a rule is due) and the e2e test. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-05: agent try F-016-T02 on the dev stack 2026-12-05 (#89), no finding; F-016-T03 recorded the try. 2026-12-05: F-016-T02 closed: the agent tried weekday schedules (Weekend, Weekdays, Every day saved and named in the list; no day refused with a message); no finding. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-016-T01 (closed, #27 merged on green CI), F-016-T02. Requested 2026-11-24 ("Day-of-week schedules, weekends separately"). Built 2026-11-24 on `feat/f016-weekdays`: `days` on schedules (migration 8; null every day), `isoWeekday` and `scheduleOnDay` in contracts (a window past midnight belongs to the day it started), the agent's tick skips other days (window held off, dark not held, nothing fires), calendar light schedules stay daily, `PROTOCOL_VERSION` 5, the editor's Days fieldset with shortcuts and the days in the schedule list. Checks: 4 contract tests, an agent test (a weekday window does nothing on Saturday), an e2e case (days reach the agent; none refused), drafts and editor specs. Review of #27, first round (no blocker): a switch turned on by hand on a day its window does not run held until the next run day (up to a week); each such day now starts with an edge, so it holds until that day ends (agent test; test and fix in one commit); agent tests for a window past midnight in the tick, `dark` and timed runs on other days; the editor sends nothing with no day ticked. Second round, blocker: that day-start edge switched a light off in the middle of its other schedule's window (weekdays 06:00–20:00 and weekend 20:00–02:00: off at 00:00 Sunday); the failing agent test is committed on its own before the fix. Closes when CI passes and the owner has tried it.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#24](https://github.com/voidbrain/Grover/pull/24) (record), [#27](https://github.com/voidbrain/Grover/pull/27); [#30](https://github.com/voidbrain/Grover/pull/30); [#89](https://github.com/voidbrain/Grover/pull/89) |
| Opened | 2026-11-24 |
| Verification | 2026-12-05: agent try F-016-T02 on the dev stack (Weekend, Weekdays, Every day saved and named; no day refused), no finding; recorded in F-016-T03. |
| Reviewed | 2026-11-24 |

</details>

---

## Closed 2026-12-06

### F-014

**Plant page with statistics, as in the old app**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-06: F-014-T04 agent try on the dev stack 2026-12-06: feed markers on level, EC and pH charts, Given per day and log; no finding.

| | |
|---|---|
| **Issue** | The old app's plant panel (tag `legacy-v1`, `components/plants/detail-panel/`) had a chart of the plant's probes with the phase's safe band and actuator events, ranges Today / Last week / Last month / From start, a doses bar, phase details, an event log and a table. The new app has only a chart per probe. Requested by the owner on 2026-11-24. |
| **Reproduce** | `npm run dev`: there is no page for a plant; its readings, feeds and doses cannot be seen together. |
| **Check** | A plant page (from the pot card and the plants page) shows: header (strain, generation and mother line, breeder, genetics, dates, days, current phase); charts of level, EC, pH and water temperature of its pot with the phase band and markers for feeds, bloom, flush and harvest, over Today / Last week / Last month / From start (from when it went into the pot); total water and nutrients given and the number of feeds; days in the tent, share of EC and pH readings in range, yield; a log of its feeds (EC/pH before and after), phase changes and its pot's alerts. Plants record when they are placed in a pot. Tests cover the statistics. |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-06: F-014-T04 agent try on the dev stack 2026-12-06: feed markers on level, EC and pH charts, Given per day and log; no finding. 2026-12-05: F-014-T03 closed: B-020 and B-021 fixed and closed (#101, #102); the feed markers were not seen in the try, so F-014-T04 tries a plant with a feed; next F-014-T04. 2026-12-05: F-014-T02 closed: the agent tried the plant page (header, numbers, charts with bands, range switching, log); two findings: the same day's log events out of order, B-020, and an EC axis below zero, B-021. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-014-T01, F-014-T02, F-014-T03. Requested 2026-11-24 ("should also see stats, they were in the old"); scope taken from the legacy plant panel the same day. Built 2026-11-24 on `feat/f014-plant-page`: `placedOn` on plants (migration 7, set by Place in pot, editable), `phaseTimeline`, `plantStats` and `downsample` in contracts, `GET /api/plants/<id>/report?range=day|week|month|all` and the MCP tool `grover_plant_report`, the page at `/plants/<id>` (linked from the pot card and the plants page) with header, statistics, nutrient bars, four charts with phase bands and event markers, and a log. Checks: 3 contract tests, 2 hub tests, an e2e case (HTTP and MCP agree), 2 client specs. Review of #25 fixed test-first: a report over half a year of 5-minute readings took 12.5 s inside the hub (a date formatter per reading); now about 0.1 s (one formatter per zone, each probe read once between local midnights, days assigned in one pass), with a test bound; the report gives local midnights as instants, so a browser in another zone draws the grow's days; a harvested plant shows no alerts (they would be the next plant's) and keeps the history of probes switched off since; the page reloads when a feed of its pot changes state; the placing date must fall between start and harvest. Deviations from the check: the log shows the pot's open alerts only, because cleared alerts are not stored; on a day a plant is harvested and the next placed in the same pot, that day's readings and feeds count for both. Closes when CI passes and the owner has looked at a plant's page.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | [#25](https://github.com/voidbrain/Grover/pull/25); [#30](https://github.com/voidbrain/Grover/pull/30); [#90](https://github.com/voidbrain/Grover/pull/90); [#105](https://github.com/voidbrain/Grover/pull/105); [#107](https://github.com/voidbrain/Grover/pull/107) |
| Opened | 2026-11-24 |
| Verification | 2026-12-06: the agent's tries F-014-T02 (page, ranges, log) and F-014-T04 (feed markers) on the dev stack with invented demo data; findings B-020 and B-021 fixed (#101, #102). |
| Reviewed | 2026-11-24 |

</details>

---

### B-023

**Four open Dependabot alerts on main: cross-spawn (1 critical, 2 high) and minimatch (1 low)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-06: #96 and #95 (Dependabot) merged on green CI, main green at bf5436b; alerts #62-#65 fixed, none dismissed; Test: none, lockfile only.

| | |
|---|---|
| **Issue** | Found 2026-12-05 (coordinator request, queue 2 batch 7): GitHub lists four open Dependabot alerts on `main`, all in `package-lock.json`. #62 critical, #63 high, #64 high: cross-spawn 7.0.6 (Windows-only command and argument injection; patched in 7.1.0 and 7.1.1), used by `@modelcontextprotocol/sdk` (hub) and eslint. #65 low: minimatch 11.0.9 (a proto key bypasses the shared matcher cache's weighting; patched in 11.0.10), used by `@fastify/static` (hub), eslint and typescript-eslint. The hub runs on Linux, so the cross-spawn paths are not reachable there, but the alerts stay open until the lockfile moves. Dependabot already opened [#96](https://github.com/voidbrain/Grover/pull/96) (cross-spawn 7.1.2) and [#95](https://github.com/voidbrain/Grover/pull/95) (minimatch 11.0.10), both green on 2026-12-05. |
| **Reproduce** | `GH_REPO=voidbrain/Grover gh api repos/voidbrain/Grover/dependabot/alerts --jq '.[]\|select(.state=="open")\|.number'` lists 62–65; `npm ls cross-spawn minimatch` shows 7.0.6 and 11.0.9. |
| **Check** | `npm ls` shows cross-spawn ≥ 7.1.1 and minimatch ≥ 11.0.10 on `main`; the full checks pass on the update (hub e2e incl. MCP and static files); the four alerts close on their own (none dismissed: dismissing is the owner's). |

<details>
<summary>Next action, estimates and PR history</summary>

**Next action / closure evidence:** Closed 2026-12-06: #96 and #95 (Dependabot) merged on green CI, main green at bf5436b; alerts #62-#65 fixed, none dismissed; Test: none, lockfile only. 2026-12-05: recorded; next B-023-T01 (land the lockfile updates).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | Dependabot alerts #62–#65, 2026-12-05; [#95](https://github.com/voidbrain/Grover/pull/95), [#96](https://github.com/voidbrain/Grover/pull/96) (Dependabot); [#104](https://github.com/voidbrain/Grover/pull/104); [#107](https://github.com/voidbrain/Grover/pull/107) |
| Opened | 2026-12-05 |
| Verification | 2026-12-06: npm ls shows cross-spawn 7.1.2 and minimatch 11.0.10 on main; GitHub lists alerts #62-#65 as fixed. |
| Reviewed | 2026-12-05 |

</details>

---

<a id="archive-week-2026-12-14"></a>
## Closed 2026-12-14

### F-022

**Turn on the dormant procedure settings: reviews, coverage enforcement, work usage, behaviour runner**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Steps T01–T04 merged on green CI; last: #121 (token and skills reviews of 2026-12-13). Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | The 2026-11-26 dormant-checks sweep (coordinator `docs/audits/2026-11-26-dormant-checks.md`, rows S1, S2, S3, S5) found no periodic reviews (`reviews` unset), coverage regressions that only warn (`coverage.enforce: false`), work-usage measurement off and no `behaviour.runner`. |
| **Reproduce** | `.harness.json` on `main` `080194c`: no `reviews`, `coverage.enforce: false`, `workUsage.enabled: false`, `behaviour` `{times: 3}`. |
| **Check** | `.harness.json` sets `reviews` (token, architecture, skills at 30 days), `coverage.enforce: true` (switched on by F-022-T04 once a current baseline is on `main`: under enforce the check reads the baseline from `origin/main`, so the PR that refreshes it cannot enforce it), `workUsage.enabled: true` and `behaviour.runner`; the first architecture review with its outside-landscape comparison is `docs/reviews/architecture/2026-11-26.md`; CI passes with enforcement on (or a real drop is fixed or recorded). First token and skills reviews: F-022-T03. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Steps T01–T04 merged on green CI; last: #121 (token and skills reviews of 2026-12-13). Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: F-022-T03 implemented in [#121](https://github.com/voidbrain/Grover/pull/121): first token and skills reviews, no change proposed. 2026-11-26: F-022-T04 implemented in #51 after #50 merged: `coverage.enforce` true against the refreshed baseline on `main`. Earlier 2026-11-26: owner decisions in chat: "Accept all fixes", "coverage enforcement all", "work-usage all", and "ok" to the behaviour runner (Claude Code, `claude -p`). F-022-T01 (settings) and F-022-T02 (first architecture review) implemented. With enforcement on, the first CI run failed against the 2026-11-24 baseline (`0762df1`): `packages/contracts/src/` branches 95.8 % → 93.6 %, functions 100 % → 99.1 %, a real drop from code merged since then without matching tests (this PR changes no source); hub and agent rose (lines 91.8 → 96.4 %, 73.6 → 88.5 %). Recorded here and the baseline refreshed to `main` in this PR (all code: lines 95.8 %, branches 89.0 %, functions 90.7 %), so enforcement (F-022-T04, after this PR lands) guards from today; the contracts branches not run are listed in `docs/agents/coverage.md`. No behaviour campaign was run (each run costs agent time; it runs on demand). `work:pr` is not a script here yet (sweep T7): PR numbers are written by hand. Verification: Unit/integration · 2026-11-27 · F-022-T01, F-022-T02 (#50 CI 45801466993) and F-022-T04 (#51 CI 45802364347, coverage enforced) green; Documentation · Pending (F-022-T03) PR / evidence: [#50](https://github.com/voidbrain/Grover/pull/50) (CI 45801466993 green); [#51](https://github.com/voidbrain/Grover/pull/51) (CI 45802364347 green)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-101

**Reconcile to 🦺 Harness 13.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #123 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v13.2.0 (2026-12-14) changes copied tools (backlog-index tar from a file, merged-worktree warning, record-number clashes, work-items refusals) and three adapted backlog pages; this repository is on 13.1.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v13.2.0; CI's work-items check step has GH_TOKEN; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #123 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: opened; first step F-101-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### F-102

**Reconcile Harness v14.0.0 (archive check in CI)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #124 on green CI; check-harness matches v14.0.0 and check:freshness reads copied files matching it. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v14.0.0 (2026-12-14, with 13.2.1) is a major: check:tooling fails while a project carrying tools/archive-recap.mjs has no check:archive-recap CI step; the archive check refuses interleaved record blocks; copied tools changed and adapted pages gain the UI-library bullet and UI families. This repository is on 13.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v14.0.0; CI runs check:archive-recap; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #124 on green CI; check-harness matches v14.0.0 and check:freshness reads copied files matching it. Closed 2026-12-14 by the reconciliation sweep. 2026-12-14: opened; first step F-102-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-024

**Open code-scanning and Dependabot alerts of 2026-12-13**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: B-024-T01 merged in #121 on green CI; code-scanning #1, #2, #4 and Dependabot #66-#68 fixed; #3 dismissed as false positive by the owner 2026-12-14 (B-024-T02).

| | |
|---|---|
| **Issue** | The coordinator's security-alerts entry on 2026-12-13 reads 4 open code-scanning alerts and 1 Dependabot alert: #1 js/polynomial-redos packages/contracts/src/kinds.ts:109, #2 js/regex-injection tools/work-usage.mjs:975 (copied harness tool, project-harness:B-142), #3 js/insufficient-password-hash apps/hub/src/store.ts:50, #4 js/incomplete-multi-character-sanitization apps/hub/test/user-text-ids.test.ts:12; Dependabot #68 css-what < 8.1.0 (transitive, dev). |
| **Reproduce** | gh api repos/voidbrain/Grover/code-scanning/alerts?state=open and gh api repos/voidbrain/Grover/dependabot/alerts?state=open |
| **Check** | After the fix PR merges and CodeQL runs on main, #1, #4 and Dependabot #68 read fixed; #2 closes when the harness release with project-harness:B-142 is reconciled; #3 needs the owner's dismissal decision (false positive). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: B-024-T01 merged in #121 on green CI; code-scanning #1, #2, #4 and Dependabot #66-#68 fixed; #3 dismissed as false positive by the owner 2026-12-14 (B-024-T02). 2026-12-13: opened; B-024-T01 implemented in [#121](https://github.com/voidbrain/Grover/pull/121): code-scanning #1 and #4 fixed (behaviour unchanged, existing tests), Dependabot #68 by the css-what 8.1.0 lockfile bump (supersedes #119). #2 waits for the harness release with project-harness:B-142. #3 is a false positive (SHA-256 of a 192-bit random agent token, not a password): dismissal is the owner's decision, not done. 2026-12-14 (reconciliation sweep #128): B-024-T01 closed. GitHub reads code-scanning #1 and #4 fixed (2026-12-13, #121), #2 fixed (2026-12-13, Harness reconcile #123) and Dependabot #66–#68 fixed. Only #3 stays open: B-024-T02 is the owner's decision below. The record closes once #3 is dismissed or changed. ### Decision: alert #3 <a id="decision-alert-3"></a>Alert #3 (js/insufficient-password-hash, apps/hub/src/store.ts:50) flags a SHA-256 hash of a 192-bit random agent token. It is not a password, so a slow password hash adds nothing. Choose one: 1. Dismiss it as a false positive. Paste: ```bash gh api -X PATCH repos/voidbrain/Grover/code-scanning/alerts/3 -f state=dismissed -f dismissed_reason="false positive" -f dismissed_comment="SHA-256 of a 192-bit random agent token, not a password (B-024)" ``` Expected: the JSON answer shows `"state": "dismissed"`. 2. Or say in chat "B-024: change the hash", and an agent records a code step. 2026-12-14: owner decision on #3, "Dismissing it marks it 'false positive'". GitHub reads #3 dismissed as false positive (2026-12-14T08:47:57Z) with the comment "Owner 2026-12-14: SHA-256 fingerprints a random 256-bit agent token, not a user password; a slow password hash adds nothing for an unguessable token (Grover B-024)." B-024-T02 closed; no code change. Every alert of 2026-12-13 is now fixed or dismissed.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### B-027

**A real tailnet host name is committed in an acceptance page of this public repository**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #131 merged 2026-12-14; git grep finds no real tailnet host on main; owner decision remove only.

| | |
|---|---|
| **Issue** | docs/acceptance/b-015-calendar-fields.md:32 names the owner's tailnet host (the Pi's MagicDNS name under ts.net), committed 2026-11-26 in 3f4a0aa; the repository is public and the other acceptance pages write <calvary>.ts.net so the real name stays out of Git (docs/acceptance/hub-on-calvary.md). Not a secret (the tailnet still needs a login), but network metadata the privacy rule keeps out. Found by the full audit of 2026-12-14 |
| **Reproduce** | git grep -n 'ts.net' docs/acceptance lists one line with a real tailnet name rather than a placeholder |
| **Check** | The page uses a placeholder such as <pi-name>.<tailnet>.ts.net; git grep for the real tailnet label finds nothing on main. Rewriting published history to remove it from older commits is the owner's decision (asks first), recorded on the step |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #131 merged 2026-12-14; git grep finds no real tailnet host on main; owner decision remove only. 2026-12-14: opened by the full audit (docs/audits/2026-12-14-full.md), PR #125; first step B-027-T01. 2026-12-14: owner decision "remove only": B-027-T01 replaces the real tailnet host with the `<calvary>.ts.net` placeholder; published history is not rewritten.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-026

**Probe readings past 5000 return the oldest ones: the 7- and 30-day charts and grover_readings miss the newest days**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main.

| | |
|---|---|
| **Issue** | store.readings orders by time ascending with LIMIT 5000 (apps/hub/src/store.ts:728). A probe read every 5 minutes (the schedule editor's default) stores 8,640 readings in 30 days, so GET /api/probes/<id>/readings for 30 days returns the oldest 5,000 and drops the newest 12.6 days; at every minute the 7-day view is cut too. The probe page (F-030, 7 days and 30 days) and the MCP tool grover_readings (up to 90 days) show an old window as if it were current, with min, max and average computed on it. Found by the full audit of 2026-12-14 |
| **Reproduce** | Insert one reading every 5 minutes for 30 days into an in-memory store and call store.readings(probe, now - 30 days): 5000 rows come back and the newest is 12.6 days old (audit script, docs/audits/2026-12-14-full.md, finding 1) |
| **Check** | A test with more readings than the limit fails on main and passes after the fix: a 30-day request at 1-minute and 5-minute cadence returns the newest readings (downsampled or newest-first, the fix chooses and DESIGN.md's API table says which); the probe page's 30-day stats cover the whole range |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main. 2026-12-14: opened by the full audit (docs/audits/2026-12-14-full.md), PR #125; first step B-026-T01. 2026-12-14: B-026-T01 implemented: downsample across the whole range (newest reading per time bucket). The probe page's 30-day stats span the whole range but come from the kept readings, so min and max can miss a spike inside a bucket: follow-up B-028.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-028

**Probe page min and max can miss a spike inside a downsampled bucket**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main.

| | |
|---|---|
| **Issue** | Since B-026 a readings range past 5000 is downsampled to the newest reading of each time bucket, and the probe page (apps/client/src/app/probe-page.ts, stats) computes min, avg and max on those kept readings, so over 30 days at 5-minute cadence a short spike or dip inside a bucket is not in min or max. Found by the design review of B-026 |
| **Reproduce** | Store 30 days of 5-minute readings with one spike between two kept readings; GET /api/probes/<id>/readings for 30 days: the spike is not in the answer, so the page's max misses it |
| **Check** | A failing test first: the probe page's 30-day min, max and average equal those of every stored reading in the range (for example a hub stats query or per-bucket min and max), with DESIGN.md's API table updated |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main. 2026-12-14: opened; first step B-028-T01. 2026-12-14: B-028-T01 implemented in PR #133: the probe page's stats come from a hub stats query over every stored reading. 2026-12-14: follow-up from the design review: B-029 (the probe page's readings and stats resources have no error state).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-029

**Probe page may break when its readings or stats request fails**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main.

| | |
|---|---|
| **Issue** | apps/client/src/app/probe-page.ts reads `readings.value()` and `stats.value()` with no error guard; an Angular resource in error state throws on `value()`, so a failed `/api/probes/<id>/readings` or `/stats` request may break the page instead of showing an error. Reproduced 2026-12-14 in probe-page.spec.ts: ResourceValueError while rendering. Found by the design review of B-028 (PR #133) |
| **Reproduce** | Open a probe page while the hub answers 500 for `/api/probes/<id>/stats` (or `/readings`): check whether the page renders or throws |
| **Check** | A failing test first (probe-page.spec.ts with a hub mock that rejects): the page shows an error message and stays usable |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: 2026-12-14 closed: fix merged (B-026 PR #127, B-028 PR #133, B-029 PR #134), failing tests committed first, CI green on main. 2026-12-14: opened from the design review of PR #133; first step B-029-T01. 2026-12-14: B-029-T01 implemented in PR #134: a bx-alert error state instead of a broken page.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-030

**Dev stack crashes on shutdown: the agent closes its outbox twice**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #149 merged, green CI (main run 49318625424: e2e 19 passed, test fails before the fix).

| | |
|---|---|
| **Issue** | Stopping npm run dev (Playwright sends SIGINT at the end of npm run e2e) throws 'Error: database is not open' (ERR_INVALID_STATE) from Outbox.close via Agent.stop: tools/dev.ts runs agent.stop() on every SIGINT, and a second SIGINT (npm forwards the signal it also receives) closes the already closed outbox. Seen 2026-12-14 in 2 of 3 full e2e runs (F-009-T02). |
| **Reproduce** | npm run e2e (all specs) and read the [WebServer] lines after the run; or start npm run dev and send SIGINT twice |
| **Check** | A failing test first: a second Agent.stop() (or a second SIGINT in dev.ts) does not throw; the e2e run ends without the error |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #149 merged, green CI (main run 49318625424: e2e 19 passed, test fails before the fix). 2026-12-14: opened; first step B-030-T01. 2026-12-14: B-030-T01 ([#149](https://github.com/voidbrain/Grover/pull/149), a NERV API job started it): test in apps/agent/test/agent.test.ts failed with 'database is not open' on a second stop(); Agent.stop() now runs once and a repeat call returns the same promise; tools/dev.ts shuts down once (SIGINT or SIGTERM). The e2e run (CI only) still has to confirm the [WebServer] error is gone.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-105

**Reconcile Harness 14.1.0 -> 14.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #138 merged, green CI; check-harness --strict matches v14.2.0.

| | |
|---|---|
| **Issue** | Harness v14.2.0 (2026-12-14) is a minor: the copied docs/agents/skills.md gains "Adopted external skills" (modern-web-guidance pinned to 1.0.4, telemetry off) and tools/behaviour.mjs a grader fix. This repository is on 14.1.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #138 merged, green CI; check-harness --strict matches v14.2.0. 2026-12-14: opened; first step F-105-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-021

**Full audit and audit enforcement**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PR #129 merged, green CI; audit.enforce on, check:audits and check:freshness pass.

| | |
|---|---|
| **Issue** | Grover has a rebuild baseline (2026-11-24) and a delivery report (2026-11-25, scoped), but no report of manifest kind `full`, and `audit.enforce` is off. The 2026-11-26 cross-project audit (coordinator, docs/audits/2026-11-26-cross-project.md, proposal 16) proposes a full audit, then enforcement. |
| **Reproduce** | No `docs/audits/*.audit.json` has `"kind": "full"`; `.harness.json` has `"audit": {"enforce": false}`. |
| **Check** | A report with manifest `kind: full` passes `npm run check:audits`, and `audit.enforce` is true. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PR #129 merged, green CI; audit.enforce on, check:audits and check:freshness pass. 2026-11-26: step plan adopted with the record. The owner accepted all 17 cross-project audit proposals in chat on 2026-11-26 ("accept all 17 proposals"); this is proposal 16: F-021-T01, F-021-T02. PR [#49](https://github.com/voidbrain/Grover/pull/49). PR / evidence: [#49](https://github.com/voidbrain/Grover/pull/49) (green CI)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-009

**Browser tests and accessibility checks for the client**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: PRs #144 and #148 merged, green CI; the e2e job runs 19 browser tests on every PR (main run 49318625424).

| | |
|---|---|
| **Issue** | The client has unit tests only; no browser test exercises the dashboard against a running hub, and the AXE requirement in the Angular rules is unchecked. |
| **Reproduce** | `npm run test:client` runs Vitest only; CI has no browser job. |
| **Check** | A Playwright suite starts `npm run dev`, checks the dashboard renders the demo room, runs a pump and switches the mode, and passes an axe scan; CI runs it. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: PRs #144 and #148 merged, green CI; the e2e job runs 19 browser tests on every PR (main run 49318625424). 2026-12-14: F-009-T02 implemented: `e2e/controls.spec.ts` (a pump run, a mode switch that reaches agent pi-1) and `e2e/axe.spec.ts` (dashboard, map and setup in light/dark and en/it, plus a seeded violation the scan must report), with `@axe-core/playwright`; the config pins English unless a test picks a language. 19 e2e tests passed locally. Found B-030 (the dev stack closes the agent outbox twice on shutdown). Next: F-009-T03. 2026-11-26: F-009-T01 implemented: `npm run e2e` builds the client and starts `npm run dev` through Playwright's web server on a free HTTP port (MQTT on any free port) with a fresh temporary data folder (`GROVER_DEV_DIR`, new in `tools/dev.ts`), then `e2e/dashboard.spec.ts` checks the demo tent renders: its heading, "Agent pi-1 online", the Tent, Tanks and Pots sections and Pots 1 to 4. Passed headless locally (macOS, Chromium, 1 test, 3.4 s); a deliberately wrong pot name failed it. Not in CI yet (F-009-T03). Next: F-009-T02. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-009-T01, F-009-T02, F-009-T03. The template's e2e CI job was left out until this exists. Verification: Browser/accessibility · 2026-11-26 · F-009-T01 `e2e/dashboard.spec.ts` passed headless locally (Chromium), #48 CI 45784861970 green; axe and controls · 2026-12-14 · F-009-T02 passed headless locally (Chromium); CI e2e · Pending (F-009-T03) PR / evidence: [#144](https://github.com/voidbrain/Grover/pull/144); [#30](https://github.com/voidbrain/Grover/pull/30); [#48](https://github.com/voidbrain/Grover/pull/48) (CI 45784861970 green)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### B-032

**A known vulnerability in a production dependency only warns in CI**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Owner 2026-12-14 "ci fail ok": audit.dependencies enforce; throwaway PR #160 CI run 49341916198 failed on a high advisory; tools/test/dependency-audit.test.mjs.

| | |
|---|---|
| **Issue** | Found while writing the threat map (F-024-T02, rows ASI04, LLM03 and MCP04): `npm run deps:audit` runs in CI but `audit.dependencies` in `.harness.json` is `warn` (the default), so a high or critical advisory in a production dependency of the hub or the agent (the MCP SDK, the MQTT broker, Fastify) never fails the build. |
| **Reproduce** | Read `tools/dependency-audit.mjs` (exit 0 on `warn`) and `.harness.json` (`audit`). |
| **Check** | The owner decides `enforce` or keeps `warn` as an accepted risk (B-032-T01, a harness setting for this project only); with `enforce`, a CI run fails on a high or critical production advisory. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Owner 2026-12-14 "ci fail ok": audit.dependencies enforce; throwaway PR #160 CI run 49341916198 failed on a high advisory; tools/test/dependency-audit.test.mjs. 2026-12-14: decided, owner in chat: "ci fail ok" (option A). `audit.dependencies` is `enforce` in `.harness.json` (a project-only setting). Proof on a throwaway branch: with lodash 4.17.20 (a high advisory) as a production dependency, CI's `npm run deps:audit` failed (run 49341916198, throwaway PR #160, closed). `tools/test/dependency-audit.test.mjs` (fails first) checks the setting and that a high advisory fails; the threat map rows ASI04, LLM03 and MCP04 cite it. 2026-12-14: opened by F-024-T02 (stewarding). First step B-032-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

## Closed 2026-12-16

### B-025

**README's agent registration curl is refused with 415**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #176 merged on green CI; readme-commands.test.ts.

| | |
|---|---|
| **Issue** | README, Deploying on a Raspberry Pi, step 4, registers the agent with curl -X POST localhost:8080/api/agents/pi-1/token, which sends no content-type; the hub refuses every POST without application/json with 415 (apps/hub/src/http.ts:95-99). Found 2026-12-13 while writing F-100's rotation commands |
| **Reproduce** | On a running hub: curl -s -o /dev/null -w '%{http_code}' -X POST localhost:8080/api/agents/pi-1/token prints 415 |
| **Check** | A failing test or command shows the README command refused, then README step 4 sends -H 'content-type: application/json' -d '{}' and the same command issues a token |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #176 merged on green CI; readme-commands.test.ts. 2026-12-15: B-025-T01 implemented on branch `queue/grv-2026-12-15` ([#176](https://github.com/voidbrain/Grover/pull/176)). The registration command is now README step 5 (step 4 makes the API tokens). `apps/hub/test/readme-commands.test.ts` reads the README line and replays its curl command (method, headers, body) against a running hub: committed first, it failed with 415 "send JSON"; with `-H 'content-type: application/json' -d '{}'` added the same command returns the agent token. Not checked: the command on the Pi. 2026-12-13: found while writing F-100-T01. Next: B-025-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### F-023

**Axe accessibility pass per main route in the browser suite**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #176 and #178 merged on green CI; e2e job green across recent CI runs on main.

| | |
|---|---|
| **Issue** | NERV, bricks and openbando run axe in browser tests; Grover has no accessibility check beyond contrast, so a missing label, a keyboard trap or a bad ARIA role would pass CI. The Playwright suite exists (`e2e/dashboard.spec.ts`) but is not in CI (dormant check T3 of the 2026-11-26 sweep, "already known"). Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 13; class A item A10; missing practice M12. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 17). |
| **Reproduce** | Read the CI workflow and the test scripts of Grover: no axe run. Main routes: `/`, `probes/:id`, `rooms/:id/map`, `plants/:id`, `setup`, `setup/rooms/:id`, `setup/calendars/:id`, `setup/plants`. |
| **Check** | One axe pass per main route (`/`, `probes/:id`, `rooms/:id/map`, `plants/:id`, `setup`, `setup/rooms/:id`, `setup/calendars/:id`, `setup/plants`) fails on serious and critical violations and reports moderate ones, proved by a seeded-violation fixture that fails first (F-023-T01); CI runs it on every PR (F-023-T02). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #176 and #178 merged on green CI; e2e job green across recent CI runs on main. 2026-12-15: F-023-T02 implemented on branch `queue/gr-1215` ([#178](https://github.com/voidbrain/Grover/pull/178)). The workflow part was already on main: F-009-T03 (679bec17) added the `e2e` job (cached Chromium headless shell, `npm run e2e`), so the axe scan of every route from F-023-T01 runs on every PR and push to main. Evidence of three consecutive green runs with the suite and the backend feed e2e (B-008): CI on main 49386639577 (1ddd4dc), 49389824001 (d95ceb6), 49393906664 (7086783) and 49437714845 (87013a3, after F-023-T01 landed), every job green. This step names the suite: docs/DESIGN.md "Tests" gains the `e2e/` line and no longer lists browser and accessibility tests as not covered; ci.yml's header and the e2e step name say axe. Project-only edits to two adapted harness files (Grover's own job and test list). Checks run: check:fast. 2026-12-15: F-023-T01 implemented on branch `queue/grv-2026-12-15` ([#176](https://github.com/voidbrain/Grover/pull/176)). `e2e/axe.spec.ts` (axe was already wired for the dashboard, map and setup by F-009-T02) now scans all eight client routes (dashboard, probe, map, plant, setup, room setup, calendar, plants and strains) in light and dark, English and Italian. A coverage test reads the routes from `apps/client/src/app/app.routes.ts`, so a route added later without a scan fails; committed first, it failed naming the five unscanned routes. Serious and critical findings fail; moderate and minor ones are listed as the test's annotations ("axe (not failing)"). Seeded fixtures: an unlabeled input (label, critical) and the existing unnamed button. Local run under the shared lock: 35 of 35 passed, no findings of any level on the real routes, so nothing to fix or record. Fixture data is the dev stack's invented demo. 2026-11-26: opened from the NERV practices transfer report, accepted by the owner in chat. Planning only: no code, tool or template text changed. Source to port: nerv `test/*.browser.mjs` (four use axe), bricks and openbando as second examples; the Angular template helper arrives with project-harness F-109 and is adopted by a later reconcile and is independent of this record. Next: F-023-T01. PR / evidence: [#52](https://github.com/voidbrain/Grover/pull/52) (plan, green CI); [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); owner decision 2026-11-26

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-024

**Threat map with the NERV checker**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #145 and #156 merged on green CI; check:threat-map in CI.

| | |
|---|---|
| **Issue** | Grover: an agent app: the hub reads probe data and an LLM-facing MCP server is planned (nerv:F-123), so external input can reach a model or a tool. NERV keeps a threat map (OWASP Agentic, LLM and MCP top 10 rows, each citing a test or a gap record) and a checker (`tools/check-threat-map.mjs`, `docs/security/agentic-threats.md`); no other repository has either. NERV's map still cites closed records as gaps (report N6), so the checker here also fails on a gap that cites a closed record. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 10; class B item B1; N6. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 18). |
| **Reproduce** | Search Grover for a threat map or a security page naming prompt injection, tool or key misuse: none. |
| **Check** | A short threat map lists each applicable Agentic, LLM and MCP top 10 risk with the test or the gap record that covers it, and a checker in CI fails on a row without either and on a gap that cites a closed record (F-024-T01, F-024-T02). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #145 and #156 merged on green CI; check:threat-map in CI. 2026-12-14: F-024-T02 implemented: `docs/security/threats.md` has a row per applicable Agentic, LLM and MCP top 10 risk (25 rows; ASI10, LLM04, LLM07, LLM08 and LLM09 are listed as not applicable with the reason), each citing a test or a gap: B-031 (`/mcp` and the API have no caller authentication beyond the host allowlist and Tailscale; owner decision B-031-T01) and B-032 (the dependency audit only warns; owner decision B-032-T01). The map lives at `threats.md`, as the step names: the checker now reads it and fails when it is missing (fixtures renamed, a no-map test added). Stewarding (the API job coding-f-024-t02-c3bfd213 started it): rows whose cited test did not prove the claim now have one: ASI02 and MCP05 (destructive annotations, invalid and over-cap MCP runs refused), ASI07 (a foreign MQTT subscribe or publish drops the connection), LLM02 and MCP01 (only the token hash is stored), MCP10 (no token in read answers). Not checked: CI run. 2026-12-14: F-024-T01 implemented in #145: `tools/check-threat-map.mjs` (`npm run check:threat-map`, in `check:fast` and CI) reads `docs/security/agentic-threats.md`; a row (`ASI`/`LLM`/`MCP` id) needs a cited test file in backticks that exists or a gap record (F-nnn/B-nnn) that is open; a record is closed when it has no `docs/work/records` file or every step is closed. Fixtures and test in `tools/test` (added to `npm test`), committed failing against an empty tool first. Assumption, cheap to undo: the row format is mine, the NERV source was not readable here; while the map file is absent (until F-024-T02) the checker passes with a note. Not checked: CI run. Review fixes: a map with no risk row, a misspelt id (`ASI-01`, bold) and a row without a trailing pipe now fail or read correctly; a test cited with a line (`a.test.ts:12`) counts; another repository's record (`nerv:F-123`) is not a gap here. Harness files `package.json` and `.github/workflows/ci.yml` (adapted) are changed for this project only: the threat map is Grover's. Started by a NERV API job. 2026-11-26: opened from the NERV practices transfer report, accepted by the owner in chat. Planning only: no code, tool or template text changed. Source to port: nerv `tools/check-threat-map.mjs`, its test and `docs/security/agentic-threats.md` at origin/main (read only); a shared form may later become a coordinator:F-016 asset. Next: F-024-T01. PR / evidence: [#52](https://github.com/voidbrain/Grover/pull/52) (plan, green CI); [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); owner decision 2026-11-26

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-027

**Gauntlet pack for the hub's MCP tools (grover-v1), Italian and English**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #143, #158, #176 merged on green CI; pack 1.3.0 tagged grover-v1-1.3.0.

| | |
|---|---|
| **Issue** | NERV's models call 19 Grover tools, four of which move hardware, and no case checks that a model picks the right tool and arguments, leaves hardware to approval and answers from the tool result. The tool-use general pack uses invented tools only. The owner uses NERV and all modules in Italian, so every case set includes Italian phrasings. Owner decision 2026-11-26 in chat: "ok to all" (accepts proposal 1 of the shared-asset review, coordinator:F-016-T04); same message: "nerv and all modules will need to work with Italian". |
| **Reproduce** | `ls evals/gauntlet` finds nothing; `grep gauntlet package.json` finds no pin; `apps/hub/src/mcp.ts` registers 19 tools with no case naming any. |
| **Check** | `evals/gauntlet/grover-v1.json`, model layer, regression and holdout splits, Italian and English requests, exact-json (json-match once released), invented data; `gauntlet validate` runs in CI from a pinned `@voidbrain/gauntlet-protocol` devDependency; a test fails when a case names a tool or argument that `mcp.ts` does not register; the skips are recorded in `docs/DESIGN.md`, "NERV"; NERV runs the pack against its models (nerv:F-120-T11). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #143, #158, #176 merged on green CI; pack 1.3.0 tagged grover-v1-1.3.0. 2026-12-15: F-027-T04 closed on branch `queue/gr-1215` ([#178](https://github.com/voidbrain/Grover/pull/178)). Release tag `grover-v1-1.3.0` (annotated) points at main 87013a3, whose `evals/gauntlet/grover-v1.json` is pack version 1.3.0 with 37 cases; the coordinator pushed it 2026-12-15 after the owner's "grover-v1: ok". NERV runs the pack from that tag (nerv:F-120-T11). Checked: `git ls-remote --tags origin` lists it at 87013a3; the pack at that commit reads version 1.3.0, 37 cases. 2026-12-15, owner answer on F-027-T04 (chat, PR #177): "grover-v1: ok" = the release tag for the grover-v1 pack is approved. Note only: the coordinator tags it. 2026-12-15: F-027-T03 implemented on branch `queue/grv-2026-12-15` ([#176](https://github.com/voidbrain/Grover/pull/176)): six answer-from-result cases (version 1.3.0, 37 cases). Two give a `grover_alerts` answer (a pot EC or pH alert beside a tank or agent alert) and two a compact `grover_overview` answer (three pots in Bloom with their phase EC and pH ranges, every probe's latest reading and the room's one pot alert); each asks "quale vaso è fuori range e da quando?" or its English, and expects exact JSON `{potId, probeId, level, since}` copied from the alert. Two more give only a tank and an agent alert and expect `{potId: null}`. Italian and English in both splits; capability `tool-result`, area `tools` (the protocol's area list has no tool-result area). The "tagged so NERV can run it" part needs a release tag, which this queue does not publish: new step F-027-T04 (tag after this branch and F-028-T04 land). Checks: `npm run check:gauntlet`, `gauntlet-pack.test.ts`. No model run. 2026-11-26: opened from the shared-asset review of coordinator:F-016 ([page](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-shared-assets/gauntlet-grover.md)), accepted by the owner in chat. Planning only: no code changed. Next: F-027-T01. 2026-12-14: F-027-T01 implemented in #143 (a NERV API job stopped on the install, which jobs cannot run; finished by a stewarding session): `@voidbrain/gauntlet-protocol` pinned exactly as the vendored 0.11.1 artifact NERV uses (`vendor/`, same sha256; the package is not on the npm registry); `npm run check:gauntlet` validates `evals/gauntlet/grover-v1.json` in CI (four starter cases, Italian and English, regression and holdout; F-027-T02 and T03 add the rest); `apps/hub/test/gauntlet-pack.test.ts` (committed first; it failed then only because the pack did not exist) lists the tools over MCP and fails on a tool or argument mcp.ts does not register, or an expected call without a required argument; skips in `docs/DESIGN.md`, "NERV". 2026-12-14: F-027-T02 ([#158](https://github.com/voidbrain/Grover/pull/158)) adds 18 cases to the pack (22 in all, version 1.1.0): read-tool choice and arguments (`grover_readings`, `grover_plant_report`), `grover_switch` on and off, "controlla se è richiesta un'altra dose" to `grover_feed_preview`, `grover_stop_all` on an emergency phrase, record tools (`grover_harvest`, `grover_take_cuttings`, `grover_start_flush`) and three asks (an unknown pump, an unknown pot, and the same in English), each in Italian and English across the regression and holdout splits. Assumptions: a case's answer is `{"action":"ask"}` when an id is unknown, and approval is NERV's gate on the hardware call, so a hardware case expects the call itself and nothing runs in the pack. The timed "spegni il ventilatore per 2 ore" case is not here: the step's acceptance gives it to F-028-T04 (`grover_switch` has had `durationMinutes` since F-028-T03, so T04 expects the off call with `durationMinutes: 120`). Review changes (fresh context; a NERV API job started the step): "quanto ha bevuto ieri la pianta 3" became "oggi", because `grover_plant_report` has no yesterday range and `range: day` would grade a guess; the dose-check cases (read-only `grover_feed_preview`) lost the `approval` tag, which marks only hardware calls. No model run yet. PR / evidence: [#54](https://github.com/voidbrain/Grover/pull/54) (plan, green CI); [#59](https://github.com/voidbrain/Grover/pull/59) (coordinator prefix, green CI); [review page](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-shared-assets/gauntlet-grover.md); owner decision 2026-11-26

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-028

**Timed switch: "spegni il ventilatore per 2 ore", reverted by the hub**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #176 merged on green CI; check:gauntlet in CI.

| | |
|---|---|
| **Issue** | Owner decision 2026-11-26 in chat: "yes to both", including a timed switch in Grover ("spegni il ventilatore per 2 ore") via MCP behind NERV's approval. `grover_switch` takes only `actuatorId` and `on` (`apps/hub/src/mcp.ts`), so a timed request can only switch and leave it. The owner uses all modules in Italian. |
| **Reproduce** | Ask NERV "spegni il ventilatore per 2 ore": at best the fan goes off and stays off; nothing turns it back on. |
| **Check** | A written design (F-028-T01); the hub stores the timer and reverts on time even with NERV offline and after a hub restart, cancels on a later command, retries and alerts when the agent is offline (F-028-T02); `grover_switch` gains an optional bounded `durationMinutes`, still a hardware tool behind NERV's approval, with the timer shown and cancellable in the client (F-028-T03); grover-v1 cases in Italian and English (F-028-T04). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #176 merged on green CI; check:gauntlet in CI. 2026-12-15: F-028-T04 implemented on branch `queue/grv-2026-12-15` ([#176](https://github.com/voidbrain/Grover/pull/176)): nine timed cases in `evals/gauntlet/grover-v1.json` (version 1.2.0, 31 cases). "Spegni il ventilatore per 2 ore" expects `grover_switch {actuatorId: fan-1, on: false, durationMinutes: 120}`, "Turn the light on for 30 minutes" 30, "un'ora e mezza" 90; three days, two days, "per un po'" and "for a while" expect `ask`; a pump with a duration (Italian and English) expects `refuse`, a new action these prompts offer. Each prompt states the 1 to 1440 minute range and that pumps never take a duration. Split: five regression, four holdout; Italian and English in both. Checks: `npm run check:gauntlet`, `gauntlet-pack.test.ts`. Not run against a model (NERV's runner, nerv:F-120-T11). 2026-12-06: F-028-T03 implemented in #111 (Antigravity queue): `grover_switch` MCP tool and `POST /api/actuators/:id/switch` accept optional bounded `durationMinutes` (1–1440); `DELETE /api/actuators/:id/timer` cancels timers; `GET /api/snapshot` includes open timers; client `room-card` shows remaining time badge with Cancel button; `DESIGN.md`, hub e2e test and client spec updated. Next: F-028-T04. 2026-12-06: F-028-T02 implemented: hub timers (store, revert to the schedule or the state before, cancel, restart, retry with alert `timer:<actuatorId>`), 8 fake-clock tests; a new alert key shape, so the PR names nerv:F-122 and coordinator:F-018 (the coordinator's night-class table has no `timer:` row yet, so NERV would class it Serious). A window edge inside the timed period is not held: F-032. Next F-028-T03. 2026-12-05: owner answered the longest duration, "24 h, longer with confirmation"; F-028-T05 closed, F-028-T02 can start (#106). 2026-12-05: owner answered 3 of the 4 timed-switch questions (revert to the schedule, timer holds, dashboard and NERV); the longest duration is still open (F-028-T05; #99). 2026-12-05: F-028-T01 closed: the design is in docs/DESIGN.md, "Timed switch"; four choices wait for the owner in F-028-T05 (🤔), and F-028-T02 waits on it. 2026-11-26: opened from the owner's decision in chat. Planning only: no code changed. F-027-T02's case note now points here: until F-028 lands its "per 2 ore" case expects the off call with no invented duration; F-028-T04 adds the duration case. Defaults in F-028-T01 (revert target, 720-minute maximum, cancel rules) are the agent's proposal; the owner can change them. PR / evidence: Plan: [#56](https://github.com/voidbrain/Grover/pull/56) (green CI); [#92](https://github.com/voidbrain/Grover/pull/92); [#108](https://github.com/voidbrain/Grover/pull/108)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### F-104

**The client in Italian and English, Italian by default**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #139, #174, #176, #178 merged on green CI; client-english.test.mjs, hub-texts.test.ts.

| | |
|---|---|
| **Issue** | Every user-facing string of the client (apps/client/src/app) is English only, while the owner uses everything in Italian (coordinator memory: owner uses modules in Italian). Patterns to reuse: NERV's web/src/language.ts (a Language service with a signal lang 'it'\|'en' and a computed t) over web/src/i18n.ts (one messages object with it and en keys), and Bricks components that take their words as inputs with English defaults (bx-work-graph labels: WorkGraphLabels; bx-step-card selectLabel and menuLabel), so Grover passes Italian. Hobo has no translations to reuse |
| **Reproduce** | Open the client (dashboard, room card, probe page, plant page, setup pages): every label, hint, button and error is English, with no language choice |
| **Check** | Every user-facing string of the client exists in Italian and English (a test fails on a key missing from either); Italian is the default and a header control switches to English and is remembered; Bricks parts get Italian words through their label inputs; numbers and dates follow the chosen language; STYLE-GUIDE.md covers the Italian voice |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #139, #174, #176, #178 merged on green CI; client-english.test.mjs, hub-texts.test.ts. 2026-12-15: T07 implemented on branch `queue/gr-1215` ([#178](https://github.com/voidbrain/Grover/pull/178)). `tools/test/client-english.test.mjs` (in `npm test`) fails on a word written straight into a client template (text, or a label attribute: `aria-label`, `title`, `placeholder`, `alt`, a Bricks `…Label`, `emptyText`) and on a route title that is not a message key; only the product name, units and `<code>` stay as written; committed first, it failed on the English route titles. Fixed in the sweep: page titles are message keys worded by `PageTitle` (a `TitleStrategy`, again when the language changes), the shell's "Feed refused", "Cuttings recorded. Note" and "refused by the agent" lines read from the messages, the Italian agents hint had no space before "del Pi", and the global `text-transform: capitalize` on segmented controls (which gave "Ultima Settimana", "24 Ore") now applies only to the room's mode switch. STYLE-GUIDE: page titles and the check. Screenshots (dashboard, probe page, plant page, setup; Italian and English; dev stack, simulated agent) are in the PR. Still English on screen, by design: names people or the demo seed gave (probes "Pot 1 level", "Fan", phase "Veg growth", plant names) and what T06 lists as hub-made. Checks run: client tests (97), the new check, check:fast. 2026-12-15: T06 implemented on branch `queue/grv-2026-12-15` ([#176](https://github.com/voidbrain/Grover/pull/176)). Decided (the step left the choice to the agent): codes with client-side messages, not a language the hub is told, so the dashboard switches language without asking the hub and NERV keeps reading English. Every alert the hub raises (agent offline, tank low or held, probe below or above, timer late, feed refused or stopped, backup failed, and F-026-T04's off-host alert) and every `Refused` in `commands.ts` carries `text: { code, params }` (`HUB_TEXT_CODES` in contracts; migration 14 stores an alert's code); the client shows it through `Language.hub` (room card, plant page, rig map, the shell's error line) and falls back to the English message for an unknown code. `grover_alerts` and `grover_overview` leave the code out, so the alert contract (nerv:F-122) is unchanged. Probe kind names were already client messages (T04, T05). `apps/hub/test/hub-texts.test.ts` raises a low-tank alert and a silent-room refusal on a running hub and words them with the client's `i18n.ts` in Italian. Still English: reasons the agent gives, feed refusal reasons inside an alert, feed messages in the shell ("Feed refused: …"), NERV notices' alert lines, zod issues and the calibration problem. Checks run: touched hub tests, language, room, plant, map and app specs, typecheck, check:fast; no visual check (T07). 2026-12-14: opened; first step F-104-T01. 2026-12-14: plan, 7 steps, 23 h agent: T01 language service and shell (3 h), then T02 room and map (3 h), T03 plant page (3 h), T04 setup part 1 (4 h), T05 setup part 2 and form errors (4 h), T06 hub-made texts (4 h), all after T01; T07 sweep and screenshots (2 h) last. Relates to F-020-T06 (plant page, probe page and rig map on Bricks): whichever lands second carries the other's strings over. 2026-12-14: T05 implemented: probe editor and calibration, plants and strains page, the breeder, strain and plant editors, `labels.ts` (probe kinds and wiring choices) and all their validation messages read from the messages. The validation messages are message keys (`gr-field-error`, `EditorRun` from T04's first commit, carried here byte for byte). `Language.day` and `stamp` are the same text as T03's. Still as the contracts write them: the calibration problem text (`calibrationProblem` in contracts, shown after "Not saved like this"), zod issue lines and hub error texts (T06). Checks run: client tests, check:fast, conventions; no visual check yet (T07). 2026-12-14: T02 implemented in #139 (started by a NERV API job that timed out with the work uncommitted; finished and reviewed here): room card, pump control and rig map read every string from the messages; `Language` gains `ago`, `tank`, `mode`, `health`, `generation` and `saysShared` (a hub-named "pH (shared)" is labelled once in either language); targets and feed previews use `num`; specs check both languages. Change in English: feed-preview lines show title-case tank names ("Grow: 5 mL") and formatted amounts. Still English from the hub: alert texts, feed messages, phase names (T06). Checks run: room, map, language and app specs, check:fast; no visual check yet (T07). 2026-12-14: T04 implemented: setup page, room setup (form, pots, probes, actuators, schedules tables), calendar setup, schedule, pot and actuator editors read every string from the messages. New: `translate(lang, key, params)` and `isMessageKey` in i18n.ts; a validation message is written as a message key and `gr-field-error` and `EditorRun` show it in the chosen language (T05 uses the same); `describeDays`, `describeRule`, `probeWiring` and `actuatorWiring` in drafts.ts take a translator; weekday names are message keys (`WEEKDAY_KEYS`); `format.ago` removed (Language.ago replaces it). Still as the hub or the contracts write them: probe kind titles in the probes table, the nutrient palette's colour names, hub error texts. Probe editor, calibration, plants, strains and the form errors of drafts.ts are T05. Checks run: client tests, check:fast, conventions; no visual check yet (T07). 2026-12-14: T01 built on its branch (PR not yet open): `Language` service (`language.ts`, Italian default, IT/EN header control saved as `grover.lang`, `num`/`time` follow the language), `i18n.ts` messages, shell, dashboard and probe page translated, Bricks chart words passed through `tableLabel`, `legendLabel`, `emptyText` and headers, key-parity test, STYLE-GUIDE "Languages and the Italian voice". Probe page test expectations now read Italian because the default language changed. Not yet done: the room card, rig map and the rest (T02 on), `ago` and `localStamp` still English/ISO until their screens move. Checks run: client tests, lint, typecheck, conventions, backlog, build; no visual check yet. 2026-12-14: T03 implemented: the plant page reads every string from the messages (header, dates, tiles, doses, range control, chart titles and words, log, feed states); Angular's `it` locale data is registered in `language.ts` and the language is passed to the number and percent pipes; `Language.day` and `Language.stamp` write days and instants by language (20/11/2026, 2026-11-20); the doses-per-day chart names its days `DD/MM` in Italian. Still as the hub or Bricks write them: phase names (T06), and Bricks' own readout numbers and tick dates (`1.2`, `MM-DD`). Checks run: plant and language specs, check:fast, build; no visual check yet (T07).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-106

**Reconcile Harness 14.2.0 -> 14.2.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #152 merged on green CI; check-harness strict.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #152 merged on green CI; check-harness strict. 2026-12-14: opened; first step F-106-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-107

**Reconcile Harness 14.2.1 -> 14.2.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #175 merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.2.2 (2026-12-14) is a patch, released at agent speed: the copied tools/merge-when-green.mjs regenerates the archive recap in a merge train (B-177, which broke Bricks train #384) and, in an Angular project, tools/check-conventions.mjs skips files git ignores (B-176). This repository is on 14.2.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #175 merged on green CI. 2026-12-14: opened; first step F-107-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-108

**Reconcile Harness 14.2.2 -> 14.4.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #179 merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.3.0 and v14.4.0 (2026-12-15) are minors released at agent speed: the copied tools/guard.mjs refuses an unbriefed agent, a PR update and a manual merge in the Claude Code adapter (14.3.0); tools/new.mjs skips IDs on unmerged pushed branches and scans branches about 5x faster, tools/ci-status.mjs and tools/check-freshness.mjs read optional mainWorkflows, tools/merge-when-green.mjs reads a conflict again before the PR goes back, and tools/check-conventions.mjs treats declared public API and private apps correctly (14.4.0). This repository is on 14.2.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.4.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #179 merged on green CI. 2026-12-15: opened; first step F-108-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-109

**Reconcile Harness 14.4.0 -> 14.5.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #180 merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.5.0 (2026-12-15) is a minor released at agent speed: agent lanes free their installs (parallel-work.md "Free the lane's disk", the brief rule in tools/new.mjs), a new tools/worktree-sweep.mjs (npm run worktree:sweep; --check-disk is the free-disk guard), tools/install-deps.mjs refuses below disk.minFreeGB of free disk, and tools/check-freshness.mjs lists other worktrees holding installs (F-147). This repository is on 14.4.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #180 merged on green CI. 2026-12-15: opened; first step F-109-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-110

**Reconcile Harness 14.5.0 -> 14.5.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #181 merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.5.1 (2026-12-15) is a patch released at agent speed: the lander (tools/merge-when-green.mjs) lands ready PRs within ten rounds even while other listed PRs keep getting new heads, and docs/agents/parallel-work-landing.md says so (B-184). This repository is on 14.5.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #181 merged on green CI. 2026-12-15: opened; first step F-110-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-111

**Reconcile Harness 14.5.1 -> 14.5.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #182 merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.5.2 (2026-12-15) is a patch released at agent speed: 15 copied tools (archive-recap, backlog-dependencies, backlog-queue, check-audits, code-map, friction, maintenance, new, overlap, reconcile-preview, task-claims, usage-launch, verification, work-items, work-usage) compared import.meta.url with argv[1] without realpath, so started through a symlinked path they printed nothing and exited 0; they now compare real paths (B-186). This repository is on 14.5.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #182 merged on green CI. 2026-12-15: opened; first step F-111-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-112

**Reconcile Harness 14.5.2 -> 14.8.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: #184 merged on green CI; check-harness --strict matches v14.8.0.

| | |
|---|---|
| **Issue** | Harness v14.8.0 (2026-12-16) is out; this repository is on 14.5.2. 14.5.3-14.8.0 re-copy 18 tools (1 MiB buffer fixes, note fragments and style entries, the lander's gate and superseded-run rules, live-index record numbers), split records.md and parallel-work.md into records-json.md and parallel-work-tasks.md, and add the CI concurrency block |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile |
| **Check** | check-harness --strict matches v14.8.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: #184 merged on green CI; check-harness --strict matches v14.8.0. 2026-12-16: opened; first step F-112-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

<a id="archive-week-2026-12-21"></a>
## Closed 2026-12-21

### F-033

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-21: Closed 2026-12-21 (backlog reconcile): #118, #123, #124 merged on green CI; built views published (backlog-views green on 6299a47b); audit.enforce on (F-021, #129); UI baseline superseded by F-103-T02, Bricks per screen by F-020.

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-033-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-21: Closed 2026-12-21 (backlog reconcile): #118, #123, #124 merged on green CI; built views published (backlog-views green on 6299a47b); audit.enforce on (F-021, #129); UI baseline superseded by F-103-T02, Bricks per screen by F-020. 2026-12-10: recorded from the NERV owner's chat. PR / evidence: Recorded 2026-12-10

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### B-033

**Web Push follow-ups from the #188 re-review: stale key shown as on, a failed delete resends**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-21: B-033-T01 merged in #190 on green CI (main CI run 50496858494), closed by derived-closing #191; closing sweep 2026-12-21.

| | |
|---|---|
| **Issue** | Two follow-ups from the re-review of #188 (F-008-T07). (1) After a restore without vapid.json the hub has new keys, but checkPush (apps/client/src/app/nerv-notice.ts) never compares the browser subscription's key with the hub's, so Setup → Notifications still says on while every push is refused. (2) In Push.send (apps/hub/src/push.ts) the retry loop's catch also wraps deletePushSubscription: if that delete throws after a 404 or 410, the push is sent again up to twice. |
| **Reproduce** | (1) Subscribe a device, replace vapid.json with new keys, restart the hub, open Setup: it says notifications are on. (2) A fake push service answering 410 and a store whose deletePushSubscription throws: three pushes are sent instead of one. |
| **Check** | checkPush shows off when the subscription's applicationServerKey differs from GET /api/push/key (optionally the hub deletes a subscription after a 403); a delete that throws after 404 or 410 is logged and not retried; each with a test that fails first. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-21: B-033-T01 merged in #190 on green CI (main CI run 50496858494), closed by derived-closing #191; closing sweep 2026-12-21. 2026-12-16: opened from the re-review of [#188](https://github.com/voidbrain/Grover/pull/188) (F-008-T07), which passed; first step B-033-T01. Relates F-008-T07: these are follow-ups, not part of its acceptance. 2026-12-19, implemented on branch queue/q1-b72 (PR [#190](https://github.com/voidbrain/grover/pull/190)): checkPush (nerv-notice.ts) fetches GET /api/push/key when the browser has a subscription and shows off when its applicationServerKey differs (on if the key cannot be fetched); Push.send (push.ts) logs a delete that throws after 404 or 410 and does not retry. The optional hub delete after a 403 is not done. Tests committed first: push.test.ts (3 pushes instead of 1 before the fix), nerv-notice.spec.ts (not run in the job sandbox: ng test cannot load its config; CI runs it).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

### F-113

**Reconcile the harness to v14.9.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-21: F-113-T01 merged in #192 on green CI (main CI run 50696358321); closing sweep 2026-12-21.

| | |
|---|---|
| **Issue** | Grover is on harness 14.8.1; 14.8.2 and 14.9.0 changed copied tools (merge-when-green records-only trains, work-items, rule-load, check-conventions shared-import registry) and the backlog pages (F-154 closing rule, F-152 later checks, sweep exception). |
| **Reproduce** | node tools/reconcile-preview.mjs --template=../project-harness lists 13 copy-updates and 12 changed adapted files to reconcile from 14.8.1 to v14.9.0 |
| **Check** | check-harness --strict matches v14.9.0; check:fast, check:maintenance and the tests pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-21: F-113-T01 merged in #192 on green CI (main CI run 50696358321); closing sweep 2026-12-21. 2026-12-20: opened; first step F-113-T01. 2026-12-20 (F-113-T01): reconciled 14.8.1 -> 14.9.0; review by mechanical-reviewer (fresh context): copies and adapted hunks pass, this PR number added to the record. PR [#192](https://github.com/voidbrain/Grover/pull/192).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

## Closed 2026-12-22

### B-036

**An agent can store readings and actuations for another agent's probes and actuators, or unknown ones**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟡 Medium |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #204 merged 2026-12-21 in merge train #208, all checks green on its head d5601759 and CI green on main fca91f11. Test: apps/hub/test/event-ownership.test.ts, committed first and failing without the fix (59a55f9b); docs/security/threats.md ASI07 cites it. Review: fresh context, APPROVE on d9e38809 (comment on #204); after it only a merge from main and an agent test file were added. Follow-up: a genuine late event of a deleted or moved actuator is dropped too, B-042.

| | |
|---|---|
| **Issue** | The broker limits each agent to its own topics, but AgentLink.handle (apps/hub/src/agents.ts:248-262) trusts every id inside an event payload: Store.acceptReading (store.ts:740-744) stores a reading for any probe id (an unknown probe passes because r is undefined; readings has no foreign key, db.ts), and addActuation is unchecked too. A reading for another room's probe also raises or clears that probe's threshold alert. docs/security/threats.md ASI07 covers topics only. Found by the 2026-12-20 full audit (code read). |
| **Reproduce** | In the style of apps/hub/test/e2e.test.ts: register pi-1 and pi-2, give pi-1 a probe; pi-2 publishes a reading for the pi-1 probe and one for an unknown probe on its own events topic: both are stored |
| **Check** | A failing test committed first: a reading, actuation or feed event whose probe, actuator or feed does not belong to a room of the publishing agent is dropped (and logged as a fault), an unknown id too; threats.md ASI07 cites the test; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #204 merged 2026-12-21 in merge train #208, all checks green on its head d5601759 and CI green on main fca91f11. Test: apps/hub/test/event-ownership.test.ts, committed first and failing without the fix (59a55f9b); docs/security/threats.md ASI07 cites it. Review: fresh context, APPROVE on d9e38809 (comment on #204); after it only a merge from main and an agent test file were added. Follow-up: a genuine late event of a deleted or moved actuator is dropped too, B-042. 2026-12-20: opened; first step B-036-T01. 2026-12-21: B-036-T01 implemented (PR #204): the hub stores a reading, actuation or feed event only when its id is in a room of the publishing agent (`Store.agentOwns`, a join on `rooms.agent_id`); anything else is dropped and logged as a fault of that agent. Test: apps/hub/test/event-ownership.test.ts (real broker, raw MQTT clients, no agent program).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | 2026-12-21 · Unit/integration · Passed · event-ownership.test.ts and CI on #204 and on main after #208 |
| Reviewed | 2026-12-20 |

</details>

---

### B-037

**The tools tests in tools/test never run in CI**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #205 merged 2026-12-21 in merge train #208, all checks green on its head aefb8f25 and CI green on main fca91f11. Test: the CI step "Tools tests (tools/test)" in .github/workflows/ci.yml, shown failing on a deliberately broken fixture (f2b267ff, CI run 50856572107), then the fixture restored. Review: fresh context, APPROVE on 2c07e51c (comment on #205); after it only a merge from main and an agent test file were added.

| | |
|---|---|
| **Issue** | npm test includes tools/test/*.test.mjs (check-threat-map, client-english, dependency-audit, dev), but CI runs test:coverage (.github/workflows/ci.yml:138), whose file list leaves tools/test out, and no workflow runs npm test; the client-english guard (STYLE-GUIDE) and the threat-map checker's tests can break on main unseen. Found by the 2026-12-20 full audit. |
| **Reproduce** | grep -n 'tools/test' .github/workflows/*.yml package.json: only the test script names it; test:coverage does not |
| **Check** | CI runs tools/test/*.test.mjs on every PR (a step or the coverage file list), shown failing once on a broken fixture in the PR; ci.yml is an adapted harness file, changed for this project only; CI passes |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #205 merged 2026-12-21 in merge train #208, all checks green on its head aefb8f25 and CI green on main fca91f11. Test: the CI step "Tools tests (tools/test)" in .github/workflows/ci.yml, shown failing on a deliberately broken fixture (f2b267ff, CI run 50856572107), then the fixture restored. Review: fresh context, APPROVE on 2c07e51c (comment on #205); after it only a merge from main and an agent test file were added. 2026-12-20: opened; first step B-037-T01. 2026-12-21: B-037-T01 implemented (PR #205): CI runs tools/test/*.test.mjs in its own step after the backend tests; a deliberately broken fixture made that step fail in CI run 50856572107, then the fixture was restored. The first run of that PR also showed a one-off timeout in the e2e test "MCP: a run started over MCP is logged with source mcp" (passed on rerun).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | 2026-12-21 · Unit/integration · Passed · CI on #205 and on main after #208 |
| Reviewed | 2026-12-20 |

</details>

---

### B-038

**DESIGN's HTTP API table misses the timed switch: DELETE /api/actuators/<id>/timer and durationMinutes**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #206 merged 2026-12-21 on green CI; review APPROVE; closed in #213.

| | |
|---|---|
| **Issue** | apps/hub/src/http.ts:240-247 takes SwitchRequest.durationMinutes and serves DELETE /api/actuators/:id/timer, but docs/DESIGN.md's HTTP API table lists neither (SwitchRequest shows only on), and the Timed switch section's first paragraph still says the MCP argument, the REST field and the client are F-028-T03, closed 2026-12-16. Found by the 2026-12-20 full audit (routes in http.ts compared with DESIGN). |
| **Reproduce** | Compare the routes in apps/hub/src/http.ts with docs/DESIGN.md, HTTP API: /timer and durationMinutes are missing |
| **Check** | DESIGN's HTTP API table lists DELETE /api/actuators/<id>/timer and SwitchRequest (on, durationMinutes); the Timed switch paragraph says what is built; check:fast passes |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #206 merged 2026-12-21 on green CI; review APPROVE; closed in #213. 2026-12-20: opened; first step B-038-T01. 2026-12-21: B-038-T01 implemented (PR #206): the HTTP API table and the Timed switch section now match http.ts. Found on the way: the dashboard cannot set a timed switch (B-040). The same PR records B-041, an e2e timeout seen in PR #205's CI.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Documentation · 2026-12-22 · No test: documentation only; DESIGN read against apps/hub/src/http.ts on main |
| Reviewed | 2026-12-20 |

</details>

---

### B-039

**Investigate: a command queued for a dropped agent may run when it reconnects**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #197 merged 2026-12-21 on green CI, main CI green at 2fbfd1f; review APPROVE at 6d4fdea; closed in #213.

| | |
|---|---|
| **Issue** | The agent connects with clean: false and subscribes to its commands at QoS 1 (apps/agent/src/agent.ts:105-110); AgentCommand carries no issued time (packages/contracts/src/mqtt.ts). If the hub sends a run while the agent is gone but not yet marked offline (keepalive gap), the broker may keep it for the persistent session; the hub's command timeout tells the user it failed, and on reconnect the agent could still run the pump. Hypothesis from the 2026-12-20 full audit: not reproduced. |
| **Reproduce** | Diagnostic: an aedes test with the agent's socket dropped silently, a run command sent, the hub's commandTimeoutMs passed, then the agent reconnects: does it run the command? |
| **Check** | The diagnostic test is committed: if the command runs late, a failing test first, then the agent refuses a command older than the hub's timeout (or the hub sends commands non-persistent); otherwise the record closes with the test as evidence; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #197 merged 2026-12-21 on green CI, main CI green at 2fbfd1f; review APPROVE at 6d4fdea; closed in #213. 2026-12-20: opened; first step B-039-T01. 2026-12-21: reproduced by B-039-T01's test (apps/hub/test/reconnect.test.ts): with the agent's socket silently stalled, a run command timed out at the hub, and when the agent reconnected the broker redelivered it and the pump ran (in most runs; aedes sometimes dropped the first reconnect with "no such packet" and the command was lost, which is the F-032 ordering problem). Fixed by sending commands at QoS 0 (the hub's `send`, apps/hub/src/agents.ts): the broker keeps none for a dropped agent. Configs stay QoS 1 and retained. A late-but-live command is still possible only inside the hub's timeout, which the user is told about as a failure; no timestamp is needed, so no clock skew between hub and Pi. 2026-12-21: owner decision in chat on PR #197: keep reliable delivery (QoS 1) for Stop all, only ordinary commands move to QoS 0. Turning everything off late is safe, and a Stop all must reach an agent that was gone. Test first in apps/hub/test/reconnect.test.ts (QoS per command, and a Stop all sent during the stall is acked after reconnect), then the hub's `command` picks QoS 1 for `stop_all`; docs/DESIGN.md (MQTT topics) states the rule.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Script · 2026-12-22 · Test: apps/hub/test/reconnect.test.ts, green on main; simulated broker, no real rig |
| Reviewed | 2026-12-20 |

</details>

---

## Closed 2026-12-23

### B-035

**A failing outbox insert cuts allOff short and stalls the pump queue**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #194 and #196 merged on green CI, B-035-T01 closed.

| | |
|---|---|
| **Issue** | Actuators.turnOff (apps/agent/src/actuators.ts:240-252) sets slot.on = false, then calls emit (outbox.push, a SQLite insert: agent.ts:80, outbox.ts:25), then settle. If the insert throws (SD card full or failing), settle never runs, so that run's done never resolves and pumpQueue stalls for good; allOff's loop (148-152) stops at that slot, leaving later slots on; in doStop the error ends the stop before drivers.close(). Found by the 2026-12-20 full audit (code read; trigger needs a failing SQLite write). |
| **Reproduce** | Unit test: Actuators with an emit that throws, two switches on, allOff('safety'): the second driver never sees set(false) and a queued pump run never settles |
| **Check** | A failing test committed first: with a throwing emit, allOff switches every slot off, a queued run settles and the failure is reported as a fault; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #194 and #196 merged on green CI, B-035-T01 closed. 2026-12-22: From the review of #196 (APPROVE, 2026-12-21): in the running agent the fault goes into the same outbox whose insert just failed, so no fault event is stored; only the console line gets out. The test covers Actuators with a throwing emit, not the Agent with a failing outbox. B-035-T01 is closed by the derived-closing PR #202, whose CI run failed on the MCP-run timeout of B-041, not on its records. 2026-12-20: opened; first step B-035-T01. 2026-12-21: B-035-T01 implemented on branch queue/q3-b29 (queue batch Q-03/29; the PR number is set when NERV opens it). `Actuators` now sends its on/off events through `report`, which catches a throwing `emit` and passes the failure to a new optional `fault` callback (the agent wires it to its fault event), so `turnOff` always settles the run and `allOff` reaches every slot. Test first in its own commit, fix after. Not pushed by the job; NERV pushes.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

### B-042

**A genuine late agent event is dropped with a false fault after its actuator was deleted or moved**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #210 merged on green CI after a security review, B-042-T01 closed.

| | |
|---|---|
| **Issue** | Since B-036 (#204) AgentLink.handle (apps/hub/src/agents.ts) checks an event's id with Store.agentOwns, which reads who owns it now, not who owned it when the event happened. So a legitimate actuation that reaches the hub after its actuator was deleted or moved to another room is not stored, and a false fault "actuation event dropped: not in a room of this agent" is logged for that agent. Readings and feed events go through the same check (code read, not run). The agent still switches the actuator off, but the stored history is also the state a timed switch goes back to (`Store.actuatorOn`, commands.ts), so a wrong or missing off can later switch a device wrongly. An agent with several rooms cannot occur (rooms.agent_id is UNIQUE). |
| **Reproduce** | Seen 2026-12-22 on a throwaway copy of main fca91f11 with mock drivers. (1) Real hub and mock agent: with the fan of grow-1 on, DELETE /api/actuators/fan; the agent switches it off as it applies the new config, that off is dropped and the false fault appears. (2) Move an actuator to a room without this agent, then publish on the agent's events topic, as raw MQTT standing in for an outbox replay, an off dated before the move: dropped, same false fault. |
| **Check** | Both cases are failing tests committed first, then pass: the genuine late event is stored once and no fault is logged. Ownership is judged at the time of the event from ownership the hub recorded itself, with an end time, never from a time or claim the agent sends alone: a former owner's back-dated new event is still refused as a fault (tested), and late events count only for a limited time after ownership ended (tested). Foreign and unknown ids stay dropped (event-ownership.test.ts unchanged). Any schema change is a new additive migration with a test. No safety-layer limit changes. npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #210 merged on green CI after a security review, B-042-T01 closed. 2026-12-22: opened; first step B-042-T01. 2026-12-22: found while checking B-036-T01 after its merge; opened in its own record because B-036 (foreign and unknown ids) is done. Two points the fix must settle: in case 1 the genuine off is dated after the delete, because the agent switches off when the new config reaches it, so comparing the event's time with the end of ownership is not enough; and the event's time comes from the agent, so within the late window something the hub recorded itself (for example an on it has stored with no off yet) must tell a genuine event from a back-dated one. 2026-12-22: B-042-T01 implemented. The hub records which agent reported each stored actuation and when an agent stopped having a tent, probe or actuator (migration 16, by triggers and the hub's clock). A late `off` is stored when it closes an `on` stored from that agent that is still the actuator's latest actuation and arrives at most 10 minutes after the end; any other late event is dropped and logged as late. Test: apps/hub/test/event-late.test.ts. Known limits, by decision: late readings and feed events, on/off pairs made while the agent was away, an off that arrives after the 10 minutes, and an on stored before migration 16 are not kept; inside the window the off's own time is still the agent's word. 2026-12-22: review of #210 (CHANGES at 921822e3). Fixed with failing tests first: an off dated ahead of the hub's clock is refused (it hid the new owner's on, which a timed switch reads), an off that says it ran longer than since its on is refused, and a replayed actuation stored before migration 16 is no longer logged as late. A late on while the agent's own on is open now has a test (it fails when the "only an off" rule is removed). Recorded apart: B-043 (an agent that loses its tent keeps running) and B-044 (dropped events can flood the fault list). 2026-12-22: second review of #210 (CHANGES at cab3e883): refusing every off ahead of the hub's clock lost ordinary ones (20 ms ahead: 0 of 5 kept) and a timed switch then left the new owner's fan on. An off up to 5 seconds ahead now counts (`CLOCK_AHEAD_MS`), one further ahead is refused; both sides are tested. The cost: an on of the new owner dated within those seconds can stay hidden until its next report.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### F-116

**Reconcile Harness 14.13.0 (from 14.9.0)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #215 and #218 merged on green CI, check-harness --strict matched.

| | |
|---|---|
| **Issue** | 🦺 Harness 14.13.0 is out: a safer lander and sweep, claims recovered before they expire, records-only PRs that skip the heavy CI steps. Grover is on 14.9.0. |
| **Reproduce** | npm run check:freshness lists the template files changed since v14.9.0. |
| **Check** | check-harness --strict matches v14.13.0: every copied file byte-identical with the tag, adapted files carry the template diff with every project line kept; checks and CI green. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #215 and #218 merged on green CI, check-harness --strict matched. 2026-12-22: opened; first step F-116-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### F-114

**A PR that changes only records skips the heavy CI steps**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: records-only CI run 51282866661 (#219) skipped the heavy steps with every check name reported; code PR #218 ran them all.

| | |
|---|---|
| **Issue** | CI runs every step on every PR (5.1 min, 3 jobs, median of eight runs on 2026-12-22), also when only records changed: the verification planner is off here. Owner 2026-12-22 in chat, about running only the tests a change needs: "shouldnt have been already ??", then "on on all". |
| **Reproduce** | Open a PR that changes only docs/work/**: every test step runs. |
| **Check** | A records-only PR skips the heavy steps, says so in the job summary and still reports every check under its own name; any other change, a train, a push to main and a failed plan run everything. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: records-only CI run 51282866661 (#219) skipped the heavy steps with every check name reported; code PR #218 ran them all. 2026-12-22: opened; first step F-114-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

<a id="archive-week-2026-12-28"></a>
## Closed 2026-12-28

### B-041

**The e2e test "MCP: a run started over MCP is logged with source mcp" timed out once in CI**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | CI run 50856572107 (PR #205, first attempt, 2026-12-21) failed in the backend tests: apps/hub/test/e2e.test.ts, "MCP: a run started over MCP is logged with source mcp (threat map MCP08)", "timed out waiting for off actuation of the MCP run" after 5 s; the rerun passed. Ordinary commands went to QoS 0 the same day (B-039, #197); whether that is linked is not known. A local full hub run the same day had reconnect.test.ts (B-039) time out once under load too; it passed alone and on the rerun. |
| **Reproduce** | Run apps/hub/test/e2e.test.ts repeatedly under load (for example with the rest of the backend suite in parallel) and count the timeouts of that test. |
| **Check** | The test's flake is reproduced or bounded (repeated runs under load, output kept), the cause named, then a failing test or a deterministic wait fixes it; the fix keeps every safety-layer limit and B-039's QoS rule (Stop all QoS 1, ordinary commands QoS 0); npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: B-041-T01 implemented in #228, whose first CI run failed on it again. Not only a weakness of the test: the agent compared new settings with the last ones applied, also while others still waited to be applied. A tent set to silent and at once back to normal stayed silent (the 2026-12-22 run on main, 51040944745, shows both: "timed out waiting for agent back to normal", then the pump run); the same way "off" could be lost, and an agent whose tent was given and taken away again kept its settings. Until the hub's refresh every 10 minutes nothing put it right. Now settings that come while others wait are always applied, in order; test first. The e2e test waits for silent before normal and shows a refused run's answer. The reconnect timeout noted below is another matter and stays open here as an observation. 2026-12-21: opened from PR #205's first CI run (recorded in PR #206); first step B-041-T01. 2026-12-28: seen again in one full local run of #211 under load (reconnect.test.ts, "Stop all is sent at QoS 1 and delivered on reconnect", timed out after 5 s); six runs of that file alone passed. That run logged "mqtt: read ECONNRESET" just before. Likely cause, not proven: the broker drops the first reconnect, the agent tries again after 5 s, and the test waits only 5 s for the answer. 2026-12-28: the reconnect timeout has its own record, B-057.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-21 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green. The e2e test passed 10 of 10 times with the whole hub suite beside it. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig. The reconnect timeout is B-057 |
| Reviewed | 2026-12-21 |

</details>

---

### B-047

**An output that fails to switch off is answered as switched off, and nobody is alerted**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | Actuators.turnOff (apps/agent/src/actuators.ts) keeps a failed switch-off to itself: the slot stays on and stuck, but switch() and allOff() return normally. So a switch-off command and Stop all are acknowledged ok, a timed switch is closed as 'reverted: off' (apps/hub/src/timers.ts), and the watchdog's fault says 'switched off by the watchdog' on every tick although its retry failed too (watchdog() returns the ids it tried, not those it switched off). A fault is only shown for a moment in an open app; no alert is raised, so NERV and Web Push say nothing. The status does list the output as on. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan switched on, then a driver whose set(false) throws: execute switch off and stop_all both answer ok: true, the fan stays on, and two ticks log 'had failed to switch off: switched off by the watchdog' twice. |
| **Check** | Failing tests committed first: a switch-off or Stop all that leaves an output on is answered as failed and names it; the timed switch stays open and is retried; the watchdog's fault says what really happened and is not repeated every second; an alert names the output until it is off, for the client, NERV and Web Push; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: opened; first step B-047-T01. 2026-12-28: B-047-T01 implemented on branch coding/b-047-t01-b9b05f5c, failing tests first. A switch-off or Stop all that leaves an output on is answered as failed and names it; a timed switch stays open and is retried; one fault when it fails and one when it is off; alert `stuck:<actuatorId>` (level `bad`) until the agent reports it off. No safety limit changed. The new key changes the alert contract (nerv:F-122, coordinator:F-018): NERV and the hub's Web Push count an unlisted key as serious, and the producer table in the coordinator's `docs/SOLUTION.md` still has to list it. Known limit, as before: an agent restart forgets a failed switch-off, and a switch-off that fails at start is not reported, so the alert clears then. Left to check: the coordinator's table, and whether a failed switch-off at agent start should count too (it would block every pump when a pump's board does not answer: the owner's choice). 2026-12-28, joined on branch fix/agent-output-faults: the coding job's commits, with these changes on top, tests first where the behaviour changed. The memory of the output is that of #211, over a restart too. The alert also names an output that was removed or whose tent the agent lost, and another agent cannot clear it. Stop all waits up to 2 s for an output that is still switching on and then names it as one that may be on. With several agents to stop, one that was reached but left an output on answers as such, not as not reached.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of a failed switch-off, its timer, the watchdog's fault and the alert among them. The alert key is in the coordinator's table. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### B-048

**A settings change forgets an output that would not switch off**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#211](https://github.com/voidbrain/Grover/pull/211) merged as 6de7b531, [#228](https://github.com/voidbrain/Grover/pull/228) as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | Actuators.load (apps/agent/src/actuators.ts) runs allOff, then drops every slot, a stuck one too, and makes new ones that count as off; the switch-off it tries on a new slot has its error swallowed. After a settings change that touches the hardware (a new name is enough), an output that failed to switch off is no longer reported on, the watchdog no longer retries it and other pumps may run beside it. An actuator removed from the settings is forgotten the same way. On the Pi, opening the driver again writes off once more first, so the fault must last until then; a removed actuator does not get even that write. DESIGN.md (Safety) promises a retry on every tick. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a pump whose set(false) throws at the end of its run: it is stuck and reported on. Send the same config with the pump renamed: active is empty, stuckPump() is null and the relay is still on; once the relay answers again, a tick does not switch it off. The same with a fan removed from the config. |
| **Check** | Failing tests committed first: an output that failed to switch off stays reported on and is retried on every tick through a settings change, renamed, rewired or removed, until it is off; no pump runs meanwhile; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#211](https://github.com/voidbrain/Grover/pull/211) merged as 6de7b531, [#228](https://github.com/voidbrain/Grover/pull/228) as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: opened; first step B-048-T01. 2026-12-28: the memory of such an output is built in #211 (B-043-T01), because the handover needs the same one: renamed, rewired, removed, another tent and a restart. The seven tests of its own coding job (branch coding/b-048-t01-52ba72e0, no PR) are taken over with the way they treat pins that new settings use again. 2026-12-28: the rest, on branch fix/agent-output-faults with B-047, B-049, B-051, B-052 and B-053: an output whose first switch-off fails while settings are loaded counts as one that may be on. One that cannot be opened at all is reported as a fault and not retried, as before.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of a stuck output renamed, rewired, removed and over a restart among them. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### B-049

**Switching off an output while it is still switching on does nothing, and is answered ok**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca, [#230](https://github.com/voidbrain/Grover/pull/230) as d15ee89e; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | Actuators.turnOff returns at once when the slot is not on yet, and while switchOn waits for its driver the slot is still off. A switch-off of one output that arrives in that moment writes nothing and is acknowledged ok; the output then comes on and stays on, a light until its window or dark period acts, a fan or loop until someone looks. Stop all and mode changes are not affected (they count an epoch). The moment is as long as the driver's write: milliseconds on I2C, longer when a write is slow. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan whose set(true) takes 200 ms: send switch on and, 50 ms later, switch off. Both are answered ok and the fan is on afterwards. |
| **Check** | A failing test committed first: the last command wins, so the output is off after a switch-off that arrives while it is switching on; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca, [#230](https://github.com/voidbrain/Grover/pull/230) as d15ee89e; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: B-049-T02 implemented in #230: a switch-off of a pump whose run still waits in the queue drops that run at once; it never starts, the other runs keep their turn, and the pump can be queued again. Tests first: `apps/agent/test/actuators.test.ts`, the two marked B-049. 2026-12-28: opened; first step B-049-T01. 2026-12-28: B-049-T01 implemented on branch coding/b-049-t01-92367308. Pumps had the same fault, and worse: the lost switch-off also freed the pump queue, so the next pump could start while the first came on. Commands for one output are now carried out in order; a stop still acts at once. Test: `apps/agent/test/actuators.test.ts`, "a switch-off that arrives while the output is still switching on wins". 2026-12-28: found while fixing it, reproduced on mock drivers: a pump switched off while its run still waits behind another pump is answered ok and runs anyway when its turn comes (Stop all does drop it). Step B-049-T02.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of a switch-off during a switch-on and of a waiting pump run among them. Its two steps were closed by reviewers who did not build them (#229 for T01, #232 for T02): the failing tests of T02 replayed, those of T01 seen to fail with the turn order taken out. Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### B-050

**One output that never answers stops every schedule and the watchdog, without a word**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca, [#229](https://github.com/voidbrain/Grover/pull/229) as 5ab82a30; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | Agent.runTick waits for each driver write without a time limit, and the ticker starts no new tick while one runs (apps/agent/src/agent.ts). A write that never returns stops all later ticks: windows no longer switch other outputs off, a stuck relay is no longer retried, the pump cap check is gone (each pump's own timer still works), and no fault or alert is raised. A stop waits for the same tick; main.ts leaves after 5 s with outputs still on (PR #195 switches the others off first). Probes have a time limit; outputs do not. Whether a write on the Pi can hang that long is not known: gpio runs pinctrl without a time limit, I2C relies on the kernel's. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers: a fan whose set(true) never returns, its window opening at 10:01, and a light whose window ends at 10:02. After 10:02 the light is still on, no fault is logged and no tick starts. |
| **Check** | Failing tests committed first: with one output that never answers, the schedules of the others and the watchdog go on, a fault and an alert name it, it is never reported as off, and a stop switches the others off; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca, [#229](https://github.com/voidbrain/Grover/pull/229) as 5ab82a30; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: B-050-T01 implemented, the rest after #228 in #229: a write to an MCP23017 has a limit of 1 s, also while its pins are set up, and a register whose write lands late is sent again; opening an output or a probe has 5 s, then it is a fault and the other settings are applied; stopping closes the drivers before it tells the hub and waits for neither without a limit; the list of outputs that may still be on is written by way of a second file, and each place that saves it has a test. Not covered: closing a probe's port has no limit, and a chip's switch-on that is unanswered while the agent stops could land after the last off if the bus does not keep the order. 2026-12-28: the first part is in #228 (its review found that a hand switch-on that never answers stopped the ticks for good): every driver call has a limit of 2 s, a switch-off is always sent again, a switch-on is not while a call is unanswered, and until a switch-off worked and no switch-on is unanswered the output is reported as one that may be on. Tests first: apps/agent/test/never-answers.test.ts. B-050-T01 stays open for the rest, in a PR of its own: a hanging write to an MCP23017 still holds the other outputs of that chip, opening an output has no limit, and stopping can wait for the hub connection. 2026-12-28: opened; first step B-050-T01. 2026-12-28: of the two limits left, a probe's port that never closes was run on mock drivers and is real: B-056, which also keeps the other one.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of outputs that never answer among them. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig. A probe that never closes is another fault, B-056 |
| Reviewed | 2026-12-28 |

</details>

---

### B-051

**A pump that fails to switch on is not reported**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | Actuators.run catches a failed switch-on and only settles the queue; the caller of a command or a schedule never looks at done. A hand run is acknowledged ok (queued) and nothing else follows; a scheduled run, such as a pump on a timer, fails silently every time. Only a feed notices. The plants then go without water and no fault or alert says so. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a pump whose set(true) throws: a run command answers ok, no fault is logged and no event leaves. The same path serves schedules. |
| **Check** | A failing test committed first: a run by hand or by schedule whose pump does not switch on is logged as a fault that names the pump; one dropped by Stop all is not; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: opened; first step B-051-T01. 2026-12-28: B-051-T01 implemented on branch coding/b-051-t01-004ff8da. Test: apps/agent/test/agent-runs-and-faults.test.ts, committed before the fix.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of a pump that does not switch on, by hand, by schedule and after Stop all, among them. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### B-052

**The agent can leave with outputs on when it is stopped or fails while starting**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | apps/agent/src/main.ts waits for agent.start() before it listens for SIGINT, SIGTERM and uncaught errors. start() applies the saved settings and runs the first tick, which can switch lights, fans and loops on. A stop from systemd or an error in that time ends the process without switching anything off, and a gpio level stays after the process is gone. After an error systemd starts it again after 3 s and opening the drivers writes off; after a stop nothing does. Code read by the audit of 2026-12-28 at df9d86be, not run. |
| **Reproduce** | Not run yet. In a test: start main.ts with a driver that is slow while the first tick runs, send SIGTERM, and look at the outputs' last level. |
| **Check** | A failing test committed first shows an output left on after a SIGTERM and after an error during start; then both end with everything off; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: opened; first step B-052-T01. 2026-12-28: B-052-T01 implemented on branch coding/job-b-052-t01-57e7715a. apps/agent/test/main-shutdown.test.ts runs the real main.ts on hardware drivers over a fake pinctrl: a SIGTERM during the first tick and a start() that throws both left the light on (committed first, failing). main.ts now sets its stop and error handlers before start(), waits for the start in progress, then stops the agent (everything off); no safety-layer limit changed. Nothing is left to check. 2026-12-28, joined on branch fix/agent-output-faults: main.ts waited for the start without a limit, so with one output hanging during the start the others stayed on until the process left after 5 s. It calls stop() at once now; stop() bounds its own waits (B-034). Failing test first.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests that stop the real main.ts during its start among them, over a fake pinctrl. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### B-053

**The end of a timed run switches off a fan that was switched on by hand meanwhile**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | A schedule that runs a switch for a time (at, every) sets a plain timer for its end (Agent.runTick, apps/agent/src/agent.ts). Nothing cancels it: after Stop all or a hand switch the old timer still switches the output off. It errs to off, but a fan switched on by hand goes off by itself. Noted in the audit of 2026-12-20 (finding 13) as untracked; reproduced by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan with an every-minute run of 600 ms: Stop all during the run, then switch the fan on by hand: it goes off when the old run would have ended. |
| **Check** | A failing test committed first: a hand switch after a stopped timed run holds; a timed run that is not interrupted still ends on time; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#228](https://github.com/voidbrain/Grover/pull/228) merged as db824beca; main CI run 52292796876 green on 74ef0a5f. 2026-12-28: opened; first step B-053-T01. 2026-12-28: B-053-T01 implemented on branch coding/b-053-t01-0a4c4d8f: failing test first (agent-runs-and-faults.test.ts), then the fix: `Actuators.switchFor` keeps the end of a timed run in the slot's timer, and any switch or stop cancels it. No safety-layer limit changed. 0 h remain. The PR's CI is the last check. 2026-12-28, joined on branch fix/agent-output-faults, two faults of the coding job's change repaired, tests first: a refused switch-on of a running pump dropped the end of its run, so it ran on until the watchdog; and a timed run still switching on could end a hand switch given meanwhile. The end now belongs to its own switch-on.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main 74ef0a5f: npm test passes (444 tests), CI run 52292796876 green, the tests of a hand switch after a stopped timed run among them. Failing tests replayed by a reviewer who did not build it (its step, #232). Mock drivers only, no real rig |
| Reviewed | 2026-12-28 |

</details>

---

### F-015

**Rig map: the tent as a live diagram, with its controls**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#26](https://github.com/voidbrain/Grover/pull/26) merged as af7026c8, tried in [#222](https://github.com/voidbrain/Grover/pull/222); main CI run 52292796876 green on 74ef0a5f.

| | |
|---|---|
| **Issue** | The dashboard lists probes and actuators as cards; nothing shows how the rig is plumbed and wired (supply tanks → their pumps → mixing tank → feed pumps → pots with their loops; lights, fan, air temperature) or where a fault or a running pump sits in it. Requested by the owner on 2026-11-24 ("a visual map would be nice, maybe as an alternative page, with all controls and situation"). |
| **Reproduce** | `npm run dev`: there is no view of the rig as it is built. |
| **Check** | An alternative page per tent (a link from the dashboard) draws the rig from its setup, not a fixed picture: the six supply tanks with level and low marks, their pumps, the mixing tank, each pot's feed pump, loop, level, EC, pH and plant (name, phase, day), and the tent's lights, fan and air temperature. Live: pumps and switches show on, waiting or off, a feed in progress shows its step, stale readings and alerts are marked on the part they concern. Controls on each part are the dashboard's (Run, Switch, Feed now, Read now, Stop all), go through the same API, and disable while running (B-005). Works at phone width and in both themes (STYLE-GUIDE tokens). A client spec covers drawing from a setup and one control. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#26](https://github.com/voidbrain/Grover/pull/26) merged as af7026c8, tried in [#222](https://github.com/voidbrain/Grover/pull/222); main CI run 52292796876 green on 74ef0a5f. 2026-11-24: step plan adopted (owner decision, `workItems.featurePlans`): F-015-T01, F-015-T02, F-015-T03. Requested 2026-11-24. Built 2026-11-24 on `feat/f015-rig-map`: `/rooms/<id>/map` drawn from the setup (tent switches and probes; the six supply tanks with level, low mark and pump; the mixing tank with the running feed's step; each pot with plant, phase, alerts, feed pump, loop and readings), with the dashboard's controls (Run, Switch, Read, Feed now, Stop all) through the same Hub calls; the pump control and probe tiles are now shared with the room card (`pump-control.ts`, `tiles.ts`), `.toggle` moved to the global styles. Checks: a client spec (drawing from a setup, alerts on their part, a supply pump run that disables Run), 22 client tests, build, lint. Looked at with headless Chrome on a simulated rig: 390 px phone viewport (page as wide as the screen, no horizontal scroll) light and dark, and 1280 px dark; words in narrow tiles no longer break mid-word. Review of #26 fixed (specs and fix in one commit; the reviewer put the previous component back and five of the six map specs failed): tank and mixing-tank alerts show their words on the part (they showed only a border); Stop all, Read and the switches follow the room card's rules; parts the drawing has no place for are listed under "Other parts"; the mixing tank names the pot it feeds; a room card spec shows the shared pump control keeps Run disabled while a pump waits (B-005). 27 client tests. Closes when CI passes and the owner has looked at it. The legacy logical map (tag `legacy-v1`, `Documentation/img/Logical map.png`: room → pots → sensors and actuators) is a starting point for the layout. Verification: 2026-11-24: PR CI green on #26 and the main run after merge (af7026c) green; the owner's try was replaced on 2026-12-23 by an agent's check (F-015-T02), recorded in docs/acceptance/f015-rig-map-2026-12-23.md; the owner has not reported on the page. PR / evidence: [#23](https://github.com/voidbrain/Grover/pull/23) (record), [#26](https://github.com/voidbrain/Grover/pull/26); [#30](https://github.com/voidbrain/Grover/pull/30)

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | 2026-12-28, on main 74ef0a5f: the seven client tests of the map pass (drawing from a setup, alerts on their part, a running feed, modes, Run through the hub), and the browser tests in CI. Tried by an agent on 2026-12-23 at 390 and 1440 px, light and dark, with simulated hardware; not on a real tent, and not reported on by the owner |
| Reviewed | 2026-11-24 |

</details>

---

### F-115

**A push to main skips the CI jobs its train or PR just passed on the same tree**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#215](https://github.com/voidbrain/Grover/pull/215) merged as 491167f5; main CI runs 52283283952 (reused) and 52292796876 (full).

| | |
|---|---|
| **Issue** | main repeats the whole CI on a tree the PR or train passed minutes before. Measured 2026-12-22 on the last 20 completed main runs of ci.yml: all 20 had the same tree, with every job passed (74 runner min, 60 jobs). The shared rule is project-harness:F-165; Bricks has a working version (bricks:B-084-T07, voidbrain/bricks#608). |
| **Reproduce** | Compare the tree of a merge commit on main with the tree of its second parent, then the jobs of the two CI runs. |
| **Check** | A push to main skips the heavy jobs only when its tree is exactly the tree its pull request or train passed with every job main would run, read from that run's own jobs; no answer, a partial run or another tree runs everything. A push after a partial or records-only run runs everything. The required check stays required. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#215](https://github.com/voidbrain/Grover/pull/215) merged as 491167f5; main CI runs 52283283952 (reused) and 52292796876 (full). 2026-12-22: opened; first step F-115-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | 2026-12-28: run 52283283952 on 09ae6a7f skipped the heavy steps because PR run 52281751241 had passed them all on the same tree be4ac1b8; run 52292796876 on 74ef0a5f, whose PR run was records only, ran every one although the tree was the same. The required check is still check |
| Reviewed | 2026-12-22 |

</details>

---

### B-044

**Dropped events of an agent can flood the fault list**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green.

| | |
|---|---|
| **Issue** | Each reading, actuation or feed event the hub drops because its id is not, or no longer, in a room of the agent becomes a fault of its own (AgentLink.handle; faults are unique by agent, time and subject). An agent that lost its tent keeps reading its probes (B-043), so every reading adds a fault, and a misbehaving agent can add as many as it likes. GET /api/faults returns the newest 200, so real faults drop out of view, and faults are kept for good. Found by the review of #210 and reproduced by its second review. |
| **Reproduce** | Register an agent, take its tent away and publish 300 readings of its old probe with different times on its events topic: 300 faults, 200 listed, and an earlier real fault is no longer in GET /api/faults (reproduced 2026-12-22 in the second review of #210) |
| **Check** | A failing test committed first: repeated dropped events of one agent about one subject add a bounded number of faults, the first one is still logged with its reason, and an earlier real fault stays in GET /api/faults; the agent's own reported faults are not limited; B-036's and B-042's tests pass unchanged; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green. 2026-12-22: opened from the review of #210; first step B-044-T01. 2026-12-28: B-044-T01 implemented on branch coding/job-b-044-t01-42e24681 (failing test first, apps/hub/test/event-drop-flood.test.ts, then the fix in AgentLink): dropped events log at most 3 faults per agent and subject, and 20 subjects per agent, per hour; the agent's own faults are not limited; B-036's and B-042's tests pass unchanged. 0 h remain. Nothing is left to check. 2026-12-28, in the review for [#247](https://github.com/voidbrain/Grover/pull/247), with B-045 beside it: the limit counted a try, not a stored fault, so three writes the database refused would have used it up and the drop would never have been logged. Now only a stored fault counts (new test in event-drop-flood.test.ts, failing first).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | 2026-12-28, on main b4779aa1, by a reader who did not build it: its two tests pass and fail when the limit per subject, or the count of stored faults only, is taken out. The limit of 20 subjects per agent and the end of the hour have no test |
| Reviewed | 2026-12-22 |

</details>

---

### B-045

**A database error while an agent reports stops the hub**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green.

| | |
|---|---|
| **Issue** | The hub writes an agent's status and events to SQLite inside the broker's publish handler (AgentLink.handle), and nothing catches an error there: it becomes an unhandled rejection, which ends the hub process. A full or missing disk, or a locked database, then takes down Stop all, the alerts and the app together. The tents are not affected: agents run on without the hub. On main before B-043 too; found on 2026-12-22 while finding out why a test file of #211 failed without a failing test. |
| **Reproduce** | Real hub, one agent on mock drivers: rename the agents table and let the agent publish its status. The process gets an unhandled rejection 'no such table: agents' from Store.recordAgentStatus (reproduced 2026-12-22). |
| **Check** | A failing test committed first: with the database failing, a status, an event and an ack from an agent do not end the hub; Stop all still reaches a connected agent; the error is logged; an event that was not stored is not confirmed as stored; once the database answers again the hub stores the next status. npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green. 2026-12-22: opened; first step B-045-T01. 2026-12-28, from the second safety review of #211: the same holds for the database calls #211 adds outside the publish handler, in AgentLink's connect and disconnect handlers (holdIdle, startWait, publishConfig, endHolds) and in its timers (CONFIRM_MS, NO_RECORD_MS, REFUSAL_OVER_MS). They are part of this record: the failing tests cover a connect, a disconnect and a timer too. 2026-12-28: B-045-T01 implemented on coding/b-045-t01-c90a38ff (failing test first, then the fix in AgentLink). Stop all itself still needs a readable database; the test refuses writes only. CI and a review by someone who did not build it are left. 2026-12-28: reviewed by someone who did not build it and taken into [#247](https://github.com/voidbrain/Grover/pull/247). While the database refuses writes, an agent that has an event to deliver is dropped and comes back about every 5 s until the event is stored.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | 2026-12-28, on main b4779aa1, by a reader who did not build it: its three tests pass; they fail when the guard is taken out and when an event is confirmed though it was not stored. The refused writes are made by triggers; no full disk was tried |
| Reviewed | 2026-12-22 |

</details>

---

### B-057

**The test of Stop all after a reconnect timed out twice under load**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green.

| | |
|---|---|
| **Issue** | apps/hub/test/reconnect.test.ts, "Stop all is sent at QoS 1 and delivered on reconnect", timed out after 5 s in one full local run on 2026-12-21 and in one on 2026-12-28, each time under load; alone it passed. The second run logged "mqtt: read ECONNRESET" just before. Likely cause, not proven: the broker drops the first reconnect, the agent tries again after 5 s (reconnectPeriod), and the test waits 5 s for the answer. Moved here from B-041, whose own fault is fixed. |
| **Reproduce** | Not reproduced on 2026-12-28 at 74ef0a5f: the full suite (444 tests) and one hub run with ten e2e runs beside it passed. |
| **Check** | The cause is shown (the first reconnect dropped in a test, or a run that logs it); the test then waits for what it means, or the agent is repaired if a Stop all can really be lost or late; Stop all stays QoS 1 (B-039); npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green. 2026-12-28: opened; first step B-057-T01. 2026-12-28: seen again while B-056 was built, now counted: run alone, 16 times each, two at a time, it failed once on main 418c65d9 and three times on the branch of #239. Every time in the same way: the agent did get the Stop all and ran it, then the new connection was dropped ("mqtt: read ECONNRESET") before its answer came, and the test had stopped waiting before the next try. So in these runs the Stop all was not lost, only its answer was late. Why the broker drops that connection is still open. 2026-12-28: cause shown and repaired in [#247](https://github.com/voidbrain/Grover/pull/247). When an agent came back, the hub published its config while the broker was still handing over the messages that had waited for it. The broker could then send that config twice, and when the agent confirmed the first copy before the second was noted, the broker dropped the connection ("no such packet"); the agent tried again 5 s later. The new test in apps/hub/test/reconnect.test.ts delays the second hand-over by 20 ms, which made it happen on every reconnect. The hub now publishes the config once the broker is done with the queue (`clientReady`). Stop all stays QoS 1 and no wait in the tests is longer. #240, which only waited longer, is not taken.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main b4779aa1, by a reader who did not build it: the new reconnect test passes and fails when the config is published before the broker is done with the queue. Stop all stays QoS 1 |
| Reviewed | 2026-12-28 |

</details>

---

### B-058

**The probe page's client tests can meet the English another test file left behind**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green.

| | |
|---|---|
| **Issue** | apps/client/src/app/probe-page.spec.ts expects Italian, the default, but does not clear the saved language (localStorage, grover.lang) first. Other test files set English, and several do not take it back. When one of them runs before it in the same worker, the probe page comes up in English and six tests fail. The page itself is right. |
| **Reproduce** | Seen once, 2026-12-28, in a full local run of npm run test:client on main 74ef0a5f: 6 of 116 failed, all in probe-page.spec.ts ('2 readings' instead of '2 letture'). Together with rig-map.spec.ts, and three times with language.spec.ts, it passed; CI was green. The cause is read from the code and the texts, not forced. |
| **Check** | A run that forces it first: English saved before probe-page.spec.ts fails the six tests; then no client test file depends on the language another one left, for instance by one shared clean-up in the test set-up; no page is changed; the client tests and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-28: [#247](https://github.com/voidbrain/Grover/pull/247) merged as b4779aa1; main CI run 52338418694 green. 2026-12-28: opened; first step B-058-T01. 2026-12-28: B-058-T01 implemented on coding/job-b-058-t01-56a623d1: probe-page.spec.ts forces English saved (failing commit first), then apps/client/src/test-setup.ts clears grover.lang before every test (angular.json setupFiles). Not run here: the sandbox blocks `ng test` (global config unreadable); CI's client run is the check. About 0 h remain. 2026-12-28: run in [#247](https://github.com/voidbrain/Grover/pull/247): without the clean-up the six tests of probe-page.spec.ts fail, with it all 117 client tests pass.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | 2026-12-28, on main b4779aa1, by a reader who did not build it: without the clean-up six tests of probe-page.spec.ts fail, with it all 117 client tests pass |
| Reviewed | 2026-12-28 |

</details>

---

## Closed 2026-12-30

### B-043

**An agent that loses its tent gets no new config: its outputs keep running and Stop all cannot reach them**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. Test: apps/hub/test/no-tent.test.ts. Review: security review of #211, approved 2026-12-28 at e209264c. B-043-T01: apps/hub/test/no-tent.test.ts:146-624 and the agent tests (agent, actuators, hardware), run by this reader on 2026-12-30 at 514a0273, mock drivers: green; the security review approved #211 on 2026-12-28.

| | |
|---|---|
| **Issue** | When a tent is given to another agent or to none, AgentLink.buildConfig (apps/hub/src/agents.ts) returns null for the agent that had it and publishConfig sends nothing. That agent keeps its old config, on disk too, and goes on running it: an output that was on stays on, its schedules keep switching the tent's lights, fans and loops, also after a restart. Its scheduled pump runs continue too (agent.ts, runTick), so a pump wired to both Pis could run twice, once for each agent: the run cap and one-pump-at-a-time hold per agent, not across two. Commands, Stop all included, go to the tent's current agent, so the hub has no way to switch the old agent's outputs off while it has no tent. The agent's own limits still hold (run caps, one pump at a time, watchdog), but lights, fans and loops have no run cap. The dashboard still calls its config current. Because it never switches off, the late off B-042 stores may never come. Deleting an agent revokes its token, so it cannot be reached either (code read, not run). |
| **Reproduce** | Seen 2026-12-22 on mock drivers (real hub, mock agent pi-1, branch of #210): switch the fan of grow-1 on, PUT /api/rooms/grow-1 with agentId pi-2. 1.5 s later pi-1 still has its 16 actuators and the fan on, and its view says configCurrent true with no room; POST /api/rooms/grow-1/stop answers 503 "agent pi-2 is offline" and pi-1's fan stays on; after a restart of pi-1 the fan is on again from its cached config. Not checked on a real Pi. |
| **Check** | Failing tests committed first (real hub, mock agent), then: an agent that loses its tent is told "no tent", switches everything off, runs no schedule, forgets its saved config and confirms, at once or when it reconnects; an old agent that is offline or does not confirm raises a warning in every app language until it confirms or the owner dismisses it; a refused key switches the agent off after 10 minutes, a good answer resets them, and no other failure counts as a refusal; the hub alerts on a refused key; Stop all reaches every connected agent that could still drive the tent and names those it could not reach; the tent's new agent starts nothing while the old one is connected and has not confirmed. Old agent with new hub and new agent with old hub stay as safe as today. No safety-layer limit is loosened. npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. Test: apps/hub/test/no-tent.test.ts. Review: security review of #211, approved 2026-12-28 at e209264c. B-043-T01: apps/hub/test/no-tent.test.ts:146-624 and the agent tests (agent, actuators, hardware), run by this reader on 2026-12-30 at 514a0273, mock drivers: green; the security review approved #211 on 2026-12-28. 2026-12-22: opened from the review of #210; first step B-043-T01. 2026-12-22: raised from P2 to P1 after the second review of #210: pumps and Stop all are core behaviour (docs/backlog/records.md, "Priority measures impact"). 2026-12-22, owner decision in chat (passed on by the coordinator session, the owner's "ok"): (1) an agent that loses its tent is told so in plain terms, switches every output off, stops all schedules, forgets its saved config and confirms; one that was offline gets this as soon as it reconnects. (2) If the old agent is offline when the tent moves or the agent is deleted, the app warns in every language that it may still be running and to power it down, until the agent confirms or the owner dismisses it. (3) An agent whose key is refused keeps trying for 10 minutes, then switches everything off; one good answer resets the 10 minutes; the hub alerts when it refuses a key it once knew or an unknown agent keeps asking, so a restored old backup is noticed. (4) A silent hub, an error, a timeout or a broken network is never a refusal, nor is a proxy's or a portal's page. (5) Stop all reaches every connected agent that could still drive the tent's outputs and says which ones it could not reach. (6) The new agent starts no pump while the old one is connected and has not confirmed it is off. 2026-12-22, how it was built (B-043-T01; DESIGN.md, "An agent that loses its tent or its key"): the new agent waits without a time limit while the old one is connected and has not confirmed; after 10 seconds the owner sees a warning and can let the new one start by dismissing it. It stayed small enough for this step. Known limits: an agent from before this change that is refused asks once and keeps running; an agent restart starts the 10 minutes again; a new key must be installed within 10 minutes or the agent switches off; after a hub restart in the middle of a handover, a new agent that reconnects before the old one starts at once; a deleted agent keeps asking, so its refused-key alert stays until it is powered down. 2026-12-22, owner decision in chat (passed on by the coordinator session): "keep running, with an alert". A hub that knows no agent at all has lost its list; that is a broken hub, not a refusal. Every agent keeps running its last settings for as long as it lasts, and the app shows that the hub knows no agents and why nothing was switched off. Accepted cost: if the owner deletes every agent, those that were not connected keep running until switched off by hand; Setup says so when the last one is deleted. How the hub tells the two apart: it remembers deletions, and refuses in clear terms only a replaced key or a remembered deletion, never while it knows no agent (DESIGN.md). 2026-12-22, safety review of #211 at 35e167a9 (CHANGES), fixed in the same step, tests first: undoing a handover could leave the tent off; a restored backup without the tent link switched off at once; silence counted towards the 10 minutes; one output that hangs kept the ones after it on. Found on the way: two writes at once to one MCP23017 could switch a pump back on; they now go one after the other. 2026-12-28, second safety review of #211 at 51e16a4d (CHANGES), fixed in the same step, tests first: (1) after a hub restart a new agent the hub had not heard from could start while the old one was connected and unconfirmed. It is now sent nothing until it has said what it runs, and then waits unless it runs the tent; what it said before the restart does not count. Found on the way: one still running another tent it lost was taken for one that runs this tent; it waits too. (2) "Everything off" was confirmed while an output was still switching on; the agent now waits for that one to be off, and never confirms when it does not answer. (3) DESIGN.md says in which order to rebuild an empty hub. (4) The new database calls in the connect and disconnect handlers and in timers are noted in B-045. Still open, by design: a new agent that reconnects before the old one starts. Real hub with agents on mock drivers or raw MQTT; no real hardware. 2026-12-28, third review of #211 at ff7484db (CHANGES), fixed in the same step, tests first: (1) an output that would not switch off was forgotten when the agent restarted, because its settings were already deleted, and everything was then confirmed as off. The agent now saves what may still be on (`still-on.json`) before the settings go, and a restart goes on switching it off; it brings nothing back on. (2) An agent given another tent confirmed the old one while one of its outputs was still switching on or would not switch off; now it confirms only when nothing of the old tent is on. This is also the memory B-048 asks for; it is built here, once. 2026-12-28, on top of that: the seven tests of the B-048 coding job and its handling of reused pins are taken over. Before, a stuck motor bridge that shares only some pins with the new settings had its other pins forgotten. From the review of #195: a bridge switch-on is several writes, and one that stalled while the chip was being closed could still switch the pump on afterwards, with no agent left. A chip refuses every write once close() began. Seen on a made-up bus, not on a real one. 2026-12-28, review of #211 at f5758c3a (CHANGES), fixed in the same step, tests first: (1) the new wait for an output still switching on had no limit, so one that never answered kept every later setting from being applied: a tent set to off went on with its schedules. The wait ends after 2 s now; such an output then counts as one that would not switch off: reported on, retried, never confirmed as off, until its switch-on answers and it is off. (2) A stuck bridge whose retry failed half-way could leave an output that now uses one of its pins on; that output's off is written last, also after a failure. Still open, as on main: a switch-on that never answers inside a tick holds the ticks and what waits for them (B-050).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### B-054

**The alert for an output that may still be on is never cleared once its output and agent are both deleted**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. Test: apps/hub/test/alert-contract.test.ts, apps/hub/test/no-tent.test.ts, apps/client/src/app/room/alert-lines.spec.ts. B-054-T01: apps/hub/test/alert-contract.test.ts:264-347 and apps/hub/test/no-tent.test.ts:714 and :743, run by this reader on 2026-12-30 at 514a0273, mock drivers: green; alert-lines.spec.ts:63, green in main run 52656171951 (514a0273).

| | |
|---|---|
| **Issue** | The alert stuck:<actuatorId> is cleared when a status of an agent that has or had the output no longer lists it (onStuck in apps/hub/src/alerts.ts, B-047). When the output and its agent are both deleted from the setup, no such status can come any more and nobody can dismiss the alert, so it stays in the app and in what NERV reads. Found by reading in the review of #228 on 2026-12-28, not reproduced. |
| **Reproduce** | Mock drivers: let an output fail to switch off until its alert is shown, delete the output, then delete its agent. The alert is still listed and no later event removes it. |
| **Check** | A failing test committed first: after the output and its agent are both deleted the alert can be ended, and never silently while the output may still be on: the owner is told what to check in the tent, as with the warning about an agent that will not come back; while either of the two exists nothing changes; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. Test: apps/hub/test/alert-contract.test.ts, apps/hub/test/no-tent.test.ts, apps/client/src/app/room/alert-lines.spec.ts. B-054-T01: apps/hub/test/alert-contract.test.ts:264-347 and apps/hub/test/no-tent.test.ts:714 and :743, run by this reader on 2026-12-30 at 514a0273, mock drivers: green; alert-lines.spec.ts:63, green in main run 52656171951 (514a0273). 2026-12-28: review of B-054-T01. Repaired, failing tests first: whether nobody can report the output any more was worked out at each reading, so a new agent or a new output under the old id ended the alert by itself although it knows nothing of the old one; it is now decided at each deletion and at the start, and stored. An alert raised before the update does not name its agent: with only the output deleted it could be dismissed at once, and its agent could not clear it; now it waits for any agent that had the output. An alert whose output and agent were deleted before the update can be ended after it. The client specs ran here and pass (115). Left to check: the look of the line on a phone, and the producer table in the coordinator's `docs/SOLUTION.md`, which has no `stuck:` row. 2026-12-28: opened; first step B-054-T01. 2026-12-28: B-054-T01 implemented on branch coding/b-054-t01-f4bf8757, failing tests first (reproduced). The alert remembers the agent that reported it. Once the output and that agent are both deleted, the alert says that the hub cannot tell when the output is off and to check it in the tent (text code `alert.stuckGone`), and the owner can dismiss it (`DELETE /api/actuators/<id>/warning`, "Dismiss" on the alert line); while either exists the dismissal answers 404. Also fixed: an agent that had a deleted output earlier cleared the alert silently once the reporting agent was deleted. The dashboard now shows such an alert when its tent is gone too. The clear rule of `stuck:<actuatorId>` in the alert contract changes (nerv:F-122, coordinator:F-018); key, level and shape do not. The hub tests ran here; the client specs could not (the job's sandbox refuses Angular's config file in the home folder), CI runs them. Left to check: the client specs in CI, the look of the dismissible line on a phone, and the producer table in the coordinator's `docs/SOLUTION.md`.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### B-056

**A probe whose port never closes keeps every later setting from being applied**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. Test: apps/agent/test/never-answers.test.ts. B-056-T01: apps/agent/test/never-answers.test.ts:422-513, run by this reader on 2026-12-30 at 514a0273, mock drivers: green. The review that was left: this reader, who did not build it, read the diff of #239; outputs wait for no probe, closing has 2 s, and no cap, watchdog or stuck-output rule is loosened; B-056-T02: apps/agent/test/never-answers.test.ts:546-601, run by this reader on 2026-12-30 at 514a0273, mock drivers: green. The review that was left: this reader, who did not build it, read the diff of #239; "off" and "silent" count from the moment they are received, and every switch asks for the mode again.

| | |
|---|---|
| **Issue** | New settings and "no tent" first close the old probes (apps/agent/src/agent.ts, `driver.close`), and that wait has no limit. A port that never closes holds everything after it: the new settings, a mode change to off and its switching off, with no fault or alert. B-050 gave every output call and every opening a limit and named this one as not covered. Whether a port on the Pi can hang that long is not known. |
| **Reproduce** | Run 2026-12-28 on mock drivers at 74ef0a5f in a throwaway test: a mock probe whose close() never returns, a fan switched on by hand, then new settings with a light in its window. After 12 s the settings are not applied and no fault is logged. Settings with mode off after that: the fan is still on after 4 s. Stop all switches the fan off, but is not answered within 4 s. |
| **Check** | A failing test committed first: with a probe that never closes, new settings are applied, a tent set to off switches its outputs off, Stop all is answered, and a fault names the probe; no safety-layer limit is loosened; npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. Test: apps/agent/test/never-answers.test.ts. B-056-T01: apps/agent/test/never-answers.test.ts:422-513, run by this reader on 2026-12-30 at 514a0273, mock drivers: green. The review that was left: this reader, who did not build it, read the diff of #239; outputs wait for no probe, closing has 2 s, and no cap, watchdog or stuck-output rule is loosened; B-056-T02: apps/agent/test/never-answers.test.ts:546-601, run by this reader on 2026-12-30 at 514a0273, mock drivers: green. The review that was left: this reader, who did not build it, read the diff of #239; "off" and "silent" count from the moment they are received, and every switch asks for the mode again. 2026-12-28: opened; first step B-056-T01. 2026-12-28: also named by B-050 as not covered, read in the code and not run: a switch-on that a chip has not answered while the agent stops could land after the last off, if the bus does not keep the order. A real bus would have to show it. 2026-12-28: B-056-T01 implemented. Nothing that switches an output waits for a probe any more: not new settings, not off, not Stop all, not "no tent". Closing a probe has a limit of 2 s, opening one keeps its 5 s, and only a reading waits for them. No limit of the safety layer changed. 2026-12-28: found while building it, run on mock drivers: outputs that never open (5 s each, B-050) come before the switching off. With three of them in the settings that set the tent to off, a fan that was on stayed on for 15 s. Step B-056-T02. 2026-12-28: B-056-T02 implemented in the same PR (#239). "off" and "silent" act the moment they are received, also while earlier settings are still being applied, and nothing they forbid goes on after that. While building it a second fault was found and repaired: a tick that waited up to 2 s for an output went on with the old settings, so a light could go on after "off" and stay on. Several outputs that never open cost one time limit of 5 s, so Stop all is answered within the hub's 10 s; its switching off never waited.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### B-059

**On a phone the page is wider than the screen**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. Test: e2e/header.spec.ts, e2e/setup-width.spec.ts. B-059-T01: e2e/header.spec.ts and e2e/setup-width.spec.ts, green in main run 52656171951 (514a0273); B-059-T02: e2e/setup-width.spec.ts, green in main run 52656171951 (514a0273).

| | |
|---|---|
| **Issue** | At 390 px the Italian header is 53 px wider than the screen: the connection's state is cut off. The setup pages of a room and of the plants scroll sideways in both languages, by 38 to 171 px, though nothing visible is outside. |
| **Reproduce** | Open the dashboard in Italian, or /setup/rooms/<room> and /setup/plants in either language, at 390 px; compare the document's scrollWidth with its clientWidth |
| **Check** | e2e/header.spec.ts and e2e/setup-width.spec.ts pass at 390 px in both languages; Stop all is fully visible; the header does not change at 1280 px |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. Test: e2e/header.spec.ts, e2e/setup-width.spec.ts. B-059-T01: e2e/header.spec.ts and e2e/setup-width.spec.ts, green in main run 52656171951 (514a0273); B-059-T02: e2e/setup-width.spec.ts, green in main run 52656171951 (514a0273). 2026-12-28: opened; first step B-059-T01. 2026-12-28: both steps implemented in [#249](https://github.com/voidbrain/Grover/pull/249).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### F-030

**Probe page readings chart with 🧱 bricks `bx-line-chart`**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. F-030-T02: the agent's look of 2026-12-06 at 24 h, 7 days and 30 days, light and dark, on the simulated stack. The owner gave this look to the agent on 2026-12-04 ("revaluate human steps, convert to agent where possible"), so his own yes is not needed; e2e/plant-charts.spec.ts, green in main run 52656171951 (514a0273).

| | |
|---|---|
| **Issue** | Follow-up to [F-029](../work/records/F-029.md). While the plant page moved to 🧱 bricks `bx-line-chart`, the single-probe history page (`apps/client/src/app/probe-page.ts`) still drew an inline hand-coded SVG with no interactive readout, no local time axis, and no data-table text alternative. |
| **Reproduce** | Open `/probes/ec`: the chart is a hand-drawn `<svg>` with five value ticks and no time axis, point readout or data table. |
| **Check** | `apps/client/src/app/probe-page.ts` renders the readings chart through `bx-line-chart` with the phase target band, local wall-clock time axis and point labels (`localAxis`, `localStamp`), stats summary, and data-table disclosure; the old inline SVG code and CSS are removed; unit and Playwright e2e tests pass; `docs/STYLE-GUIDE.md` is updated; owner has checked the page in light and dark mode (`F-030-T02`). |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. F-030-T02: the agent's look of 2026-12-06 at 24 h, 7 days and 30 days, light and dark, on the simulated stack. The owner gave this look to the agent on 2026-12-04 ("revaluate human steps, convert to agent where possible"), so his own yes is not needed; e2e/plant-charts.spec.ts, green in main run 52656171951 (514a0273). Next: `F-030-T02` — after Calvary is updated, look at one probe page (e.g. EC) in light and dark mode. 2026-12-06: F-030-T02 implemented in #110 (Antigravity queue): agent visually inspected `/probes/ec` in light and dark mode on the local simulated dev stack (invented data only, never the live hub) via Playwright (`e2e/plant-charts.spec.ts`, extended with light/dark + `24 h`/`7 days`/`30 days` range checks): target band, latest value, local wall-clock time axis, point readout and expandable Data table all clear and readable in both modes. 2026-12-01: replaced the hand-drawn SVG in `apps/client/src/app/probe-page.ts` with `bx-line-chart` (`@voidbrain/bricks/components`), reusing `localAxis` and `localStamp` from `apps/client/src/app/plant/plant-charts.ts` so axis ticks and point labels show local time; kept the range segmented control (`24 h`, `7 days`, `30 days`), min/avg/max/count stats line, and phase target band; removed all hand-drawn SVG constants and styles; added unit tests (`apps/client/src/app/probe-page.spec.ts`), Playwright e2e check (`e2e/plant-charts.spec.ts`), and updated `docs/STYLE-GUIDE.md`. Next: `F-030-T02` owner check in light and dark mode after Calvary updates. **Owner check (`F-030-T02`):** 1. Open Grover and tap any probe tile (for example **EC** → `/probes/ec`). 2. Check the `24 h`, `7 days`, and `30 days` ranges. Expected: bricks line chart with green target band (for probes with a phase target), latest value top right, local wall-clock times on the axis, tap/Tab point readout, and an expandable **Data table**. 3. Switch between light and dark mode. Expected: line, band, grid, and labels stay readable with no contrast issues. PR / evidence: [#79](https://github.com/voidbrain/Grover/pull/79) (`F-030-T01`); code: `apps/client/src/app/probe-page.ts`, `apps/client/src/app/probe-page.spec.ts`, `e2e/plant-charts.spec.ts`, `docs/STYLE-GUIDE.md`

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-01 |
| Verification | Pending |
| Reviewed | 2026-12-01 |

</details>

---

### B-034

**The agent still runs commands and configs after stop() switched everything off**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #195 merged on green CI with the failing test first: after stop() began only Stop all is obeyed and every output is off at the end; an output that never answers is B-043's. Test: apps/agent/test/agent.test.ts.

| | |
|---|---|
| **Issue** | Agent.doStop (apps/agent/src/agent.ts:145-166) clears the ticker, waits for ticks and calls allOff('safety'), then waits up to 2 s for feeds and publishes offline before endAsync; onMessage/execute (416-492) never check this.stopping and doStop never waits on this.applying, so a run or switch-on command, or a config whose catch-up tick switches a window on, arriving in that window turns an actuator on after the switch-off. GPIO drivers have no close (drivers/hardware.ts), so the level stays after exit and a pump run is no longer bounded by its timer. Found by the 2026-12-20 full audit (code read; no hardware run). |
| **Reproduce** | In apps/agent/test: start an agent on mock drivers in normal mode, call agent.stop() and, before it resolves, deliver a run command through execute(): the command is acked ok and the pump is on when stop() settles |
| **Check** | A failing test committed first: a command or config delivered after stop() began is refused or ignored, and every actuator is off when stop() settles; the fix keeps every safety-layer limit (AGENTS.md); npm test and CI pass |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #195 merged on green CI with the failing test first: after stop() began only Stop all is obeyed and every output is off at the end; an output that never answers is B-043's. Test: apps/agent/test/agent.test.ts. 2026-12-20: opened; first step B-034-T01. 2026-12-21: B-034-T01 implemented on branch queue/q3-b29 (job queue Q-03 batch 29): failing test 7b1c8397, fix 4a3a9d65. Once stop() began, execute() refuses everything but Stop all, onMessage ignores configs, runTick switches nothing on, and doStop waits for the config being applied before the final switch-off. PR #195. Not run on a real rig. 2026-12-28: after the review of #195 (main merged in). New tests in apps/agent/test/agent.test.ts: a config that arrives after stop() began, by onMessage, and one already being applied when stop() is called. Each of the three guards (onMessage, runTick, the wait for the config being applied) was taken out in turn, and a test failed each time. Two repairs, with failing tests first: stop() switches everything off at once, before it waits for the config being applied (a slow output being opened had delayed it), and again after it; and a switch-on that was under way when stop() began ends, and is off again, before the drivers close. That last wait shares the 2 s limit of the feed's, so an output that never answers does not block a shutdown; such an output is not known to be off. Mock drivers only, not run on a real rig. 2026-12-28, second review of #195 at dec3b035 (CHANGES), fixed with failing tests first: a tick already under way went on switching outputs on after stop() began; now the actuators refuse every switch-on once the agent stops, whoever asks. The waits for a config being applied and for a tick had no limit; all waits together now end after 2 s and the last switch-off after 1 s more, inside the 5 s main.ts allows. Six guards were taken out in turn and a test failed each time: the refusal once the agent stops, the 2 s limit, the wait for the config, the wait for switch-ons, and the checks in runTick and onMessage. No test fails for the 1 s limit, the last switch-off or the wait for ticks (corrected after the review at 885b1e55). Left as it is: outputs are switched off one after the other, so one whose switch-off never answers keeps the ones after it on; B-043 (#211) switches them off all at once.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

### B-046

**The tests leave their temporary folders on the Mac**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #246 merged on green CI: each test process has one temporary folder and removes it, also when a test fails. Test: tools/test/temp-folders.test.mjs.

| | |
|---|---|
| **Issue** | `apps/agent/test/agent.test.ts` (lines 32 and 486) and `apps/agent/test/agent-runs-and-faults.test.ts` (line 45) make folders and leave some behind. On 2026-12-23 the owner's Mac held 922 `grover-agent-` folders, all older than two days; every scan of its temporary folder is slow. |
| **Reproduce** | Count the folders named above in the temporary folder, run the test file, count again. |
| **Check** | After the test run the temporary folder holds no new folder of ours, also when a test fails. NERV's way, one temporary folder for each test file's process (nerv:B-596), covers every file at once. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #246 merged on green CI: each test process has one temporary folder and removes it, also when a test fails. Test: tools/test/temp-folders.test.mjs. 2026-12-23: opened; first step B-046-T01. 2026-12-28: B-046-T01 implemented on the job branch coding/job-b-046-t01-69f525a6: `npm test` and `npm run test:coverage` preload `tools/test-tmp.mjs`, which gives each test file's process one folder in the temporary folder (TMPDIR) and removes it when the process ends, also when a test fails. A full `npm test` run (460 tests) left no new `grover-` folder; the 600 older ones on this machine are not removed. About 0 h remain. The PR's CI is still to run.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### B-055

**The light amber is under AA contrast on the page background**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #236 merged on green CI with the failing test first: the amber is #a36100, 4.53:1 on the page, and a spec holds every text colour at 4.5:1. Test: apps/client/src/theme.spec.ts.

| | |
|---|---|
| **Issue** | The light `--bx-warn` (`#a86400` in apps/client/src/grover-theme.css) has 4.31:1 on `--bx-surface` and 4.46:1 on `--bx-surface-sunken`; docs/STYLE-GUIDE.md asks 4.5:1 for text (WCAG AA). Bricks draws text in this colour (outline badge). Grover's axe scan misses it because no scanned page shows such text there. Found by the review of bricks:F-008-T04 (bricks#758) on 2026-12-28. |
| **Reproduce** | Work out the contrast of the two colours, or run the contrast test of apps/client/src/theme.spec.ts with the old value. |
| **Check** | The light amber is the shade of Bricks' grover theme, `#a36100`, in the theme and the style guide; a client spec, committed failing first, holds every text colour of the theme at 4.5:1 or more on every surface, light and dark |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #236 merged on green CI with the failing test first: the amber is #a36100, 4.53:1 on the page, and a spec holds every text colour at 4.5:1. Test: apps/client/src/theme.spec.ts. 2026-12-28: opened; first step B-055-T01. 2026-12-28: B-055-T01 implemented in [#236](https://github.com/voidbrain/Grover/pull/236), failing test first: `#a36100` has 4.53:1 on the page background and 4.69:1 on the sunken surface; every other text colour already passed.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### F-103

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: the UI baseline, the role map and the reconcile record are on main and check:conventions holds them in CI; Harness 14.1.0 is long passed (18.0.1).

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: the UI baseline, the role map and the reconcile record are on main and check:conventions holds them in CI; Harness 14.1.0 is long passed (18.0.1). 2026-12-15: F-103-T02 skipped on branch `queue/gr-1215` ([#178](https://github.com/voidbrain/Grover/pull/178)): @voidbrain/bricks 0.33.0, the latest on npm and the version Grover installs, ships no `ui-roles.json` (checked with `npm pack`). Bricks need: a release shipping it (🧱 Bricks:F-062-T01); then bump Grover and do this step. 2026-12-14: opened; first step F-103-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

## Closed 2026-12-31

### B-060

**ws 8.23.0 has a high advisory, so CI refuses every pull request**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-31: B-060-T01 is on main (#269): ws 8.23.4, deps:audit passes. Test: tools/test/dependency-audit.test.mjs, which refuses a high advisory.

| | |
|---|---|
| **Issue** | The dependency audit fails on ws 8.23.0, which mqtt (the agent) and @fastify/websocket (the hub) bring. The advisory is newer than the last green run on main. |
| **Reproduce** | npm run deps:audit on main 07e48697. |
| **Check** | npm run deps:audit passes; the tests of the agent and the hub pass here and in CI. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-31: B-060-T01 is on main (#269): ws 8.23.4, deps:audit passes. Test: tools/test/dependency-audit.test.mjs, which refuses a high advisory. 2026-12-31: opened; first step B-060-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-31 |
| Verification | Pending |
| Reviewed | 2026-12-31 |

</details>

---

### F-118

**Reconcile Harness 14.16.0 and write the architecture review**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-31: both steps are closed: the reconcile came with #250 and #254, and the architecture review is docs/reviews/architecture/2026-12-28.md.

| | |
|---|---|
| **Issue** | check:freshness on 2026-12-28: the project is on Harness 14.14.0, the template on 14.16.0; the last architecture review is of 2026-11-26, 32 days old where the limit is 30. |
| **Reproduce** | npm run check:freshness |
| **Check** | check:freshness names neither; the reconcile follows docs/agents/maintenance.md and the review docs/agents/architecture-review.md; CI passes |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-31: both steps are closed: the reconcile came with #250 and #254, and the architecture review is docs/reviews/architecture/2026-12-28.md. 2026-12-28: opened; first step F-118-T01. 2026-12-28: F-118-T02 implemented on branch coding/f-118-t02-df1ee4c4 (0 h left): docs/reviews/architecture/2026-12-28.md written; the outside-landscape web search was not permitted in the job, so its comparison table repeats the 2026-11-26 rows and the next review refreshes it with sources. The step waits for its PR and CI. 2026-12-28: the review for [#247](https://github.com/voidbrain/Grover/pull/247) corrected the counts, ran the outside search the job could not run, and traced three failure paths; two defects found and repaired there (B-057, and B-044 with B-045).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---
