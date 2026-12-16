# <a id="top"></a>Grover backlog

Current work ledger, reviewed 14 December 2026 against main `bda4259`. Reconciliation sweep: PRs #126–#129 green. Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 62.25 h agent + 12 h owner across 59 open steps of 24 features and 2 other records. 2 h of actual effort recorded on 2 steps. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="f-005"></a>[✨ F-005](#top)

**Deploy hub and agent on the Pi behind Tailscale**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.5 h agent + 1 h owner | — | [F-003-T02](#f-003-t02), [F-018-T03](#f-018-t03) | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/pi-deploy.md) F-005-T04 — Owner installs the agent on a small second Pi in the tent (later) (Planned).

| | |
|---|---|
| **Issue** | systemd units and deploy steps exist (`deploy/`, README) but have not been run on a Pi: the hub goes on Calvary (NERV-03), the agent on a small second Pi in the tent. |
| **Reproduce** | README, "Deploying on a Raspberry Pi", steps 1 to 6. |
| **Check** | The hub starts at boot on Calvary and the agent on the tent Pi; `https://<pi>.<tailnet>.ts.net` opens the dashboard from a phone on the tailnet and not from outside it; NERV lists the Grover tools at `/mcp`. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who |
|---|---|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-005-t04"></a>F-005-T04 — Owner installs the agent on a small second Pi in the tent (later) | 0 h | 0 h | 0 h agent + 1 h owner | Planned | — | [F-003-T02](#f-003-t02), [F-005-T03](#f-005-t03), [F-018-T03](#f-018-t03) | hardware | [🧑‍🔧](acceptance/pi-deploy.md) |
| 🟢 Small | <a id="f-005-t03"></a>F-005-T03 — Fix the README and service files from the first installs (hub on Calvary, agent on the tent Pi) | 0.5 h | 0 h | 0.5 h | Planned | [F-005-T04](#f-005-t04) | — | hardware | ⏳ 🤖 |
| 🟢 Small | **Total** | 0.5 h (3 of 4 steps) | 0 h (0 of 4 steps recorded) | 0.5 h agent + 1 h owner | 2 of 4 completed | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status |
|---|---|---|---|---|
| — | <a id="f-005-t01"></a>F-005-T01 — Owner installs the Grover hub on Calvary (NERV-03) behind Tailscale | 0 h | 0 h | Completed |
| — | <a id="f-005-t02"></a>F-005-T02 — Owner checks NERV lists the Grover tools (waits on nerv:F-123-T02) | — | 0 h | Completed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-005.md)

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

### <a id="f-003"></a>[✨ F-003](#top)

**Hardware bring-up on the Raspberry Pi**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔺 P1 | 🟡 Medium | 2.25 h agent + 4.5 h owner | [F-005-T04](#f-005-t04) | [F-004-T02](#f-004-t02) | ⏳ | ⏳ 🧑‍🔧 | 🤔 |

🧑 **→** Next: [🤔](decisions/level-sensor.md) F-003-T01 — Owner chooses the water-level sensor (Ready).

| | |
|---|---|
| **Issue** | The real drivers (DS18B20, ADS1115, GPIO through `pinctrl`, MCP23017) have never run on a device; pump flows (`mlPerSecond`) and caps (`maxRunMs`) are unknown; the water-level sensor of the old build (two-pin, HC-SR04 style) cannot be timed from Node. |
| **Reproduce** | [Hardware bring-up](guides/hardware-bring-up.md), steps 1 to 6, on the Pi. |
| **Check** | Every probe reads a plausible value, every relay switches, each pump delivers its calibrated volume ± 10 %, and stopping the agent or the hub stops a running pump as described in step 6. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who |
|---|---|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-003-t01"></a>F-003-T01 — Owner chooses the water-level sensor | 0 h | 0 h | 0 h agent + 0.5 h owner | Ready | — | [F-003-T03](#f-003-t03) | hardware | [🤔](decisions/level-sensor.md) |
| 🟢 Small | <a id="f-003-t02"></a>F-003-T02 — Owner runs bring-up steps 1–4 on the Pi (buses, bindings, reads, switches) | 0 h | 0 h | 0 h agent + 2 h owner | Planned | [F-005-T04](#f-005-t04) | [F-003-T04](#f-003-t04), [F-004-T02](#f-004-t02) | hardware | ⏳ 🧑‍🔧 |
| 🟡 Medium | <a id="f-003-t03"></a>F-003-T03 — Driver for the chosen level sensor | 2 h | 0 h | 2 h | Planned | [F-003-T01](#f-003-t01) | [F-003-T04](#f-003-t04) | hardware | ⏳ 🤖 |
| 🟢 Small | <a id="f-003-t04"></a>F-003-T04 — Owner runs bring-up steps 5–6 on the Pi (pump calibration, levels, a first feed, safety) | 0 h | 0 h | 0 h agent + 2 h owner | Planned | [F-003-T02](#f-003-t02), [F-003-T03](#f-003-t03) | [F-003-T05](#f-003-t05) | hardware | ⏳ 🧑‍🔧 |
| 🟢 Small | <a id="f-003-t05"></a>F-003-T05 — Record the bring-up results; open B- records for driver faults | 0.25 h | 0 h | 0.25 h | Planned | [F-003-T04](#f-003-t04) | — | hardware | ⏳ 🤖 |
| 🟡 Medium | **Total** | 2.25 h | 0 h (0 of 5 steps recorded) | 2.25 h agent + 4.5 h owner | 0 of 5 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-003.md)

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="f-004"></a>[✨ F-004](#top)

**Calibrate analog probes (volts to pH and EC)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔺 P1 | 🟢 Small | 0.25 h agent + 1 h owner | [F-003-T02](#f-003-t02) | — | ⏳ | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-004-T02 — Owner calibrates the real pH and EC probes on the Pi (Planned).

| | |
|---|---|
| **Issue** | The `ads1115` driver returns volts, and the hub treats them as pH or EC: dosing on a real rig would be wrong until calibration exists. |
| **Reproduce** | Bind a pH probe with `ads1115` and read it: the value is a voltage (about 1.5–2.5), not a pH. |
| **Check** | A calibrated probe reports pH within ± 0.1 of buffer solutions 4 and 7 and EC within ± 0.1 mS/cm of the calibration solution, compensated (pH slope by temperature, EC to 25 °C) with the chosen water temperature probe; calibration points are taken from the probe editor with a raw reading that is not stored as a measurement; an analog pH/EC probe without calibration is never used to plan a feed, and the preview says why; unit tests cover the maths, the agent and the feed guard. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-004-t02"></a>F-004-T02 — Owner calibrates the real pH and EC probes on the Pi | 0 h | 0 h | 0 h agent + 1 h owner | Planned | [F-003-T02](#f-003-t02) | [F-004-T03](#f-004-t03) | hardware | ⏳ 🧑‍🔧 | — |
| 🟢 Small | <a id="f-004-t03"></a>F-004-T03 — Record the calibration result; fix what it found | 0.25 h | 0 h | 0.25 h | Planned | [F-004-T02](#f-004-t02) | — | hardware | ⏳ 🤖 | — |
| 🟢 Small | **Total** | 0.25 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0.25 h agent + 1 h owner | 1 of 3 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-004-t01"></a>F-004-T01 — Build analog probe calibration | — | 0 h | Completed | [PR #21](https://github.com/voidbrain/Grover/pull/21) implementation |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-004.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-004-T01: [PR #21](https://github.com/voidbrain/Grover/pull/21) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="f-027"></a>[✨ F-027](#top)

**Gauntlet pack for the hub's MCP tools (grover-v1), Italian and English**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟡 Medium | 2.5 h | — | [F-028-T04](#f-028-t04) | 🤖 | — | — |

💻 **→** Next: F-027-T02 — Tool-choice, approval and argument cases, Italian and English (Implemented; verification pending).

| | |
|---|---|
| **Issue** | NERV's models call 19 Grover tools, four of which move hardware, and no case checks that a model picks the right tool and arguments, leaves hardware to approval and answers from the tool result. The tool-use general pack uses invented tools only. The owner uses NERV and all modules in Italian, so every case set includes Italian phrasings. Owner decision 2026-11-26 in chat: "ok to all" (accepts proposal 1 of the shared-asset review, coordinator:F-016-T04); same message: "nerv and all modules will need to work with Italian". |
| **Reproduce** | `ls evals/gauntlet` finds nothing; `grep gauntlet package.json` finds no pin; `apps/hub/src/mcp.ts` registers 19 tools with no case naming any. |
| **Check** | `evals/gauntlet/grover-v1.json`, model layer, regression and holdout splits, Italian and English requests, exact-json (json-match once released), invented data; `gauntlet validate` runs in CI from a pinned `@voidbrain/gauntlet-protocol` devDependency; a test fails when a case names a tool or argument that `mcp.ts` does not register; the skips are recorded in `docs/DESIGN.md`, "NERV"; NERV runs the pack against its models (nerv:F-120-T11). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-027-t02"></a>F-027-T02 — Tool-choice, approval and argument cases, Italian and English | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-027-T03](#f-027-t03), [F-028-T04](#f-028-t04) | maintenance | [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #56](https://github.com/voidbrain/Grover/pull/56) timed-switch case note; [PR #158](https://github.com/voidbrain/Grover/pull/158) implemented; awaiting CI |
| 🟢 Small | <a id="f-027-t03"></a>F-027-T03 — Answer-from-result cases on overview and alerts payloads, Italian and English | 1 h | 0 h | 1 h | Implemented; verification pending | [F-027-T02](#f-027-t02) | — | maintenance | [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟡 Medium | **Total** | 3.5 h | 0 h (0 of 4 steps recorded) | 2.5 h | 2 of 4 completed | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-027-t01"></a>F-027-T01 — Pin gauntlet-protocol, validate in CI, tool-name test and recorded skips | 0.75 h | 0 h | Completed | [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #143](https://github.com/voidbrain/Grover/pull/143) implemented; awaiting CI |
| — | <a id="f-027-t04"></a>F-027-T04 — Tag the grover-v1 pack release so NERV can run it | 0.25 h | 0 h | Completed | [PR #176](https://github.com/voidbrain/Grover/pull/176) opened; [PR #178](https://github.com/voidbrain/Grover/pull/178) closed: tag named |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-027.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-027-T01: [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #143](https://github.com/voidbrain/Grover/pull/143) implemented; awaiting CI · F-027-T02: [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #56](https://github.com/voidbrain/Grover/pull/56) timed-switch case note; [PR #158](https://github.com/voidbrain/Grover/pull/158) implemented; awaiting CI · F-027-T03: [PR #54](https://github.com/voidbrain/Grover/pull/54) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented · F-027-T04: [PR #176](https://github.com/voidbrain/Grover/pull/176) opened; [PR #178](https://github.com/voidbrain/Grover/pull/178) closed: tag named. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-103"></a>[✨ F-103](#top)

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-103-T02 — Point conventions.uiRoles at Bricks' role map and write the first docs/ui-baseline.json (Planned).

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-103-t02"></a>F-103-T02 — Point conventions.uiRoles at Bricks' role map and write the first docs/ui-baseline.json | — | 0 h | 0.5 h | Planned | bricks-adoption | [PR #130](https://github.com/voidbrain/Grover/pull/130) Harness v14.1.0 reconcile; [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 2 steps recorded) | 0.5 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-103-t01"></a>F-103-T01 — Copy the changed files from v14.1.0, carry the adapted diffs, move the stamp | — | 0 h | Completed | [PR #130](https://github.com/voidbrain/Grover/pull/130) Harness v14.1.0 reconcile |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-103.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-103-T01: [PR #130](https://github.com/voidbrain/Grover/pull/130) Harness v14.1.0 reconcile · F-103-T02: [PR #130](https://github.com/voidbrain/Grover/pull/130) Harness v14.1.0 reconcile; [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-008"></a>[✨ F-008](#top)

**Alerts for NERV: out-of-range values, offline agent, faults**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟡 Medium | 4 h agent + 0.25 h owner | `nerv:F-122-T02`, `blocks:F-001-T06` | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-008-T08 — Evaluate sharing NERV's Web Push code with Grover (blocks criterion) before the port (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Nothing tells the owner when pH, EC, temperature or level leave the phase range, when an agent goes offline or a driver faults; NERV can only poll `grover_overview`. |
| **Reproduce** | Stop the agent or push a reading outside the range: nothing is raised. |
| **Check** | The hub raises and clears alerts with hysteresis, lists them in the client and through an MCP tool, and NERV can deliver them (its own pack, recorded in NERV's backlog). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-008-t08"></a>F-008-T08 — Evaluate sharing NERV's Web Push code with Grover (blocks criterion) before the port | — | 0 h | 1 h | Implemented; verification pending | — | [F-008-T07](#f-008-t07) | alerts | 🤖 | [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #155](https://github.com/voidbrain/Grover/pull/155) implemented: decision note |
| 🟢 Small | <a id="f-008-t03"></a>F-008-T03 — Owner sees a Grover alert delivered by NERV (waits on nerv:F-122-T02) | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | `nerv:F-122-T02` | — | alerts | ⏳ 🧑‍🔧 | — |
| 🟡 Medium | <a id="f-008-t07"></a>F-008-T07 — Notify the owner with Grover closed (Web Push) | — | 0 h | 3 h | Planned | [F-008-T08](#f-008-t08), `blocks:F-001-T06` | — | alerts | ⏳ 🤖 | [PR #140](https://github.com/voidbrain/Grover/pull/140) record; [PR #154](https://github.com/voidbrain/Grover/pull/154) record |
| 🟡 Medium | **Total** | 6.5 h (6 of 9 steps) | 0 h (0 of 9 steps recorded) | 4 h agent + 0.25 h owner | 6 of 9 completed | | | | | |

<details><summary>Done steps (6)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-008-t01"></a>F-008-T01 — Build Grover-side alerts (thresholds, feeds, offline agents) | — | 0 h | Completed | [PR #17](https://github.com/voidbrain/Grover/pull/17) implementation |
| — | <a id="f-008-t02"></a>F-008-T02 — Hysteresis at alert thresholds | 1.5 h | 0 h | Completed | [PR #35](https://github.com/voidbrain/Grover/pull/35) feature |
| — | <a id="f-008-t04"></a>F-008-T04 — Write the alert contract for NERV | 1.5 h | 0 h | Completed | [PR #53](https://github.com/voidbrain/Grover/pull/53) feature |
| — | <a id="f-008-t05"></a>F-008-T05 — Tell the owner when NERV stops reading alerts | 3 h | 0 h | Completed | [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature |
| — | <a id="f-008-t06"></a>F-008-T06 — Probe alerts carry context.probeKind | 0.5 h | 0 h | Completed | [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature |
| — | <a id="f-008-t09"></a>F-008-T09 — Owner chooses: Web Push as the first 🧊 Blocks package (A) or a copy in Grover (B) | 0 h | 0 h | Completed | [PR #155](https://github.com/voidbrain/Grover/pull/155) record; [PR #169](https://github.com/voidbrain/Grover/pull/169) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #17](https://github.com/voidbrain/Grover/pull/17) implementation · F-008-T02: [PR #35](https://github.com/voidbrain/Grover/pull/35) feature · F-008-T04: [PR #53](https://github.com/voidbrain/Grover/pull/53) feature · F-008-T05: [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature · F-008-T06: [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature · F-008-T07: [PR #140](https://github.com/voidbrain/Grover/pull/140) record; [PR #154](https://github.com/voidbrain/Grover/pull/154) record · F-008-T08: [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #155](https://github.com/voidbrain/Grover/pull/155) implemented: decision note · F-008-T09: [PR #155](https://github.com/voidbrain/Grover/pull/155) record; [PR #169](https://github.com/voidbrain/Grover/pull/169) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-026"></a>[✨ F-026](#top)

**Hub backup schedule, off-host copy and restore drill**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟡 Medium | 4 h agent + 0.75 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-026-T02 — Restore drill as an automated test (Implemented; verification pending).

| | |
|---|---|
| **Issue** | F-010 gave the hub a `backup` command (`apps/hub/src/backup.ts`) but nothing runs it: no schedule, the copy lives on the same SD card as the database, and no restore has ever been tried outside a unit test. A dead SD card loses the grow history. NERV has a tested restore drill (`test/restore-drill.test.ts`); Grover has none. The coordinator's durable-data table (F-021) reads this record. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), class C item C4; missing practices M8 and M10 (soak not proposed); situation-gap row X3. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 20). |
| **Reproduce** | `npm run hub -- backup <file>` works on demand; search the repository for a timer, cron or scheduled job that calls it: none. No file documents where a copy goes or how to restore. |
| **Check** | A scheduled backup with retention runs on the Pi (F-026-T01); a test restores the newest copy into a running hub and reads its rooms and readings (F-026-T02); the owner chooses where the off-host copy goes (F-026-T03) and the copy happens (F-026-T04, set up on the Mac by the owner in F-026-T06); the owner restores once on the Pi from the off-host copy and the date is recorded (F-026-T05). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-026-t02"></a>F-026-T02 — Restore drill as an automated test | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-026-T05](#f-026-t05) | maintenance | 🤖 | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #157](https://github.com/voidbrain/Grover/pull/157) implemented; awaiting CI |
| 🟡 Medium | <a id="f-026-t04"></a>F-026-T04 — Encrypted off-host copy of the backup into iCloud Drive (NERV-backups/grover), pulled by the Mac | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | — | [F-026-T05](#f-026-t05), [F-026-T06](#f-026-t06) | maintenance | 🤖 | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟢 Small | <a id="f-026-t06"></a>F-026-T06 — Owner: turn on iCloud Drive on the Mac, keep the backup key, load the pull job | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-026-T04](#f-026-t04) | [F-026-T05](#f-026-t05) | maintenance | ⏳ 🧑‍🔧 | [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded |
| 🟢 Small | <a id="f-026-t05"></a>F-026-T05 — Owner: restore once on the Pi from the off-host copy | 0 h | 0 h | 0 h agent + 0.5 h owner | Planned | [F-026-T02](#f-026-t02), [F-026-T04](#f-026-t04), [F-026-T06](#f-026-t06) | — | maintenance | ⏳ 🧑‍🔧 | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan |
| 🟡 Medium | **Total** | 6 h (5 of 6 steps) | 0 h (0 of 6 steps recorded) | 4 h agent + 0.75 h owner | 2 of 6 completed | | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-026-t01"></a>F-026-T01 — Scheduled backup with retention | 2 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #141](https://github.com/voidbrain/Grover/pull/141) implemented; awaiting CI |
| — | <a id="f-026-t03"></a>F-026-T03 — Owner: choose where the off-host copy goes | 0 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-026.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-026-T01: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #141](https://github.com/voidbrain/Grover/pull/141) implemented; awaiting CI · F-026-T02: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #157](https://github.com/voidbrain/Grover/pull/157) implemented; awaiting CI · F-026-T03: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded · F-026-T04: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented · F-026-T05: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan · F-026-T06: [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-104"></a>[✨ F-104](#top)

**The client in Italian and English, Italian by default**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟣 Very large | 17 h | — | — | 🤖 | — | — |

💻 **→** Next: F-104-T03 — Plant page and its charts in Italian and English, numbers and dates by language (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Every user-facing string of the client (apps/client/src/app) is English only, while the owner uses everything in Italian (coordinator memory: owner uses modules in Italian). Patterns to reuse: NERV's web/src/language.ts (a Language service with a signal lang 'it'\|'en' and a computed t) over web/src/i18n.ts (one messages object with it and en keys), and Bricks components that take their words as inputs with English defaults (bx-work-graph labels: WorkGraphLabels; bx-step-card selectLabel and menuLabel), so Grover passes Italian. Hobo has no translations to reuse |
| **Reproduce** | Open the client (dashboard, room card, probe page, plant page, setup pages): every label, hint, button and error is English, with no language choice |
| **Check** | Every user-facing string of the client exists in Italian and English (a test fails on a key missing from either); Italian is the default and a header control switches to English and is remembered; Bricks parts get Italian words through their label inputs; numbers and dates follow the chosen language; STYLE-GUIDE.md covers the Italian voice |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-104-t03"></a>F-104-T03 — Plant page and its charts in Italian and English, numbers and dates by language | — | 0 h | 3 h | Implemented; verification pending | — | [F-104-T07](#f-104-t07) | app | [PR #171](https://github.com/voidbrain/Grover/pull/171) recorded |
| 🟡 Medium | <a id="f-104-t04"></a>F-104-T04 — Setup page, rooms, calendars, schedules, pots and actuators in Italian and English | — | 0 h | 4 h | Implemented; verification pending | — | [F-104-T07](#f-104-t07) | app | [PR #172](https://github.com/voidbrain/Grover/pull/172) recorded |
| 🟡 Medium | <a id="f-104-t05"></a>F-104-T05 — Probe editor and calibration, plants and strains, form errors in Italian and English | — | 0 h | 4 h | Implemented; verification pending | — | [F-104-T07](#f-104-t07) | app | [PR #173](https://github.com/voidbrain/Grover/pull/173) recorded |
| 🟡 Medium | <a id="f-104-t06"></a>F-104-T06 — Hub-made texts the client shows in Italian: alerts, refusals, probe kind names | — | 0 h | 4 h | Implemented; verification pending | — | [F-104-T07](#f-104-t07) | app | [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟡 Medium | <a id="f-104-t07"></a>F-104-T07 — Italian sweep: no English left, style guide voice, screenshots in both languages | — | 0 h | 2 h | Implemented; verification pending | [F-104-T03](#f-104-t03), [F-104-T04](#f-104-t04), [F-104-T05](#f-104-t05), [F-104-T06](#f-104-t06) | — | app | [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded |
| 🟣 Very large | **Total** | — | 0 h (0 of 7 steps recorded) | 17 h | 2 of 7 completed | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-104-t01"></a>F-104-T01 — Language service and it/en messages (NERV's pattern), Italian default with a saved header switch; app shell, dashboard and probe page translated; a test that both languages have the same keys | — | 0 h | Completed | [PR #135](https://github.com/voidbrain/Grover/pull/135) recorded; [PR #137](https://github.com/voidbrain/Grover/pull/137) built by a NERV API job (claude-sdk, Sonnet) |
| — | <a id="f-104-t02"></a>F-104-T02 — Room card, pump control and rig map in Italian and English | — | 0 h | Completed | [PR #139](https://github.com/voidbrain/Grover/pull/139) started by a NERV API job (timed out); finished after review |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-104.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-104-T01: [PR #135](https://github.com/voidbrain/Grover/pull/135) recorded; [PR #137](https://github.com/voidbrain/Grover/pull/137) built by a NERV API job (claude-sdk, Sonnet) · F-104-T02: [PR #139](https://github.com/voidbrain/Grover/pull/139) started by a NERV API job (timed out); finished after review · F-104-T03: [PR #171](https://github.com/voidbrain/Grover/pull/171) recorded · F-104-T04: [PR #172](https://github.com/voidbrain/Grover/pull/172) recorded · F-104-T05: [PR #173](https://github.com/voidbrain/Grover/pull/173) recorded · F-104-T06: [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented · F-104-T07: [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-015"></a>[✨ F-015](#top)

**Rig map: the tent as a live diagram, with its controls**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h agent + 0.5 h owner | — | — | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/dev-stack.md#rig-map) F-015-T02 — Owner tries the rig map on a phone and a laptop, light and dark on the dev stack (Ready).

| | |
|---|---|
| **Issue** | The dashboard lists probes and actuators as cards; nothing shows how the rig is plumbed and wired (supply tanks → their pumps → mixing tank → feed pumps → pots with their loops; lights, fan, air temperature) or where a fault or a running pump sits in it. Requested by the owner on 2026-11-24 ("a visual map would be nice, maybe as an alternative page, with all controls and situation"). |
| **Reproduce** | `npm run dev`: there is no view of the rig as it is built. |
| **Check** | An alternative page per tent (a link from the dashboard) draws the rig from its setup, not a fixed picture: the six supply tanks with level and low marks, their pumps, the mixing tank, each pot's feed pump, loop, level, EC, pH and plant (name, phase, day), and the tent's lights, fan and air temperature. Live: pumps and switches show on, waiting or off, a feed in progress shows its step, stale readings and alerts are marked on the part they concern. Controls on each part are the dashboard's (Run, Switch, Feed now, Read now, Stop all), go through the same API, and disable while running (B-005). Works at phone width and in both themes (STYLE-GUIDE tokens). A client spec covers drawing from a setup and one control. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-015-t02"></a>F-015-T02 — Owner tries the rig map on a phone and a laptop, light and dark on the dev stack | 0 h | 0 h | 0 h agent + 0.5 h owner | Ready | — | [F-015-T03](#f-015-t03) | app | [🧑‍🔧](acceptance/dev-stack.md#rig-map) | — |
| 🟢 Small | <a id="f-015-t03"></a>F-015-T03 — Record the try of the rig map; fix what it found | 0.25 h | 0 h | 0.25 h | Planned | [F-015-T02](#f-015-t02) | — | app | ⏳ 🤖 | — |
| 🟢 Small | **Total** | 0.25 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0.25 h agent + 0.5 h owner | 1 of 3 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-015-t01"></a>F-015-T01 — Build the rig map | — | 0 h | Completed | [PR #26](https://github.com/voidbrain/Grover/pull/26) implementation |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-015.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-015-T01: [PR #26](https://github.com/voidbrain/Grover/pull/26) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="f-018"></a>[✨ F-018](#top)

**Pumps through an L298N driver (two pins on the MCP23017)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h agent + 1.5 h owner | [F-005-T04](#f-005-t04) | — | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/pump-wiring.md) F-018-T01 — Owner writes down the pump wiring (L298N inputs on MCP23017 pins) (Ready).

| | |
|---|---|
| **Issue** | The old rig drove each pump through an L298N motor driver: two MCP23017 pins per pump (`pin1`, `pin2` in tag `legacy-v1`). The new `mcp23017` binding drives one pin, which suits a relay but leaves the second L298N input unmanaged. The owner said "L298N probably" on 2026-11-24; the old I²C addresses will be remapped by hand, so no import of them. |
| **Reproduce** | Bind a pump with `mcp23017`: only one pin is set; nothing holds the other input of the bridge. |
| **Check** | An `l298n` actuator binding (MCP23017 address, the two input pins, optional enable pin, active level) for pumps only: on is IN1 high and IN2 low, off is both low, and the agent claims both pins low at start and on stop and shutdown; the probe editor offers it; a mock test shows both pins off after stop, a watchdog trip and shutdown; hardware notes in docs/DESIGN.md. Device check: each pump runs forward and stops, recorded here. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-018-t01"></a>F-018-T01 — Owner writes down the pump wiring (L298N inputs on MCP23017 pins) | 0 h | 0 h | 0 h agent + 0.5 h owner | Ready | — | [F-018-T03](#f-018-t03) | hardware | [🧑‍🔧](acceptance/pump-wiring.md) | — |
| 🟢 Small | <a id="f-018-t03"></a>F-018-T03 — Owner runs each pump forward and stops it on the Pi | 0 h | 0 h | 0 h agent + 1 h owner | Planned | [F-018-T01](#f-018-t01), [F-005-T04](#f-005-t04) | [F-018-T04](#f-018-t04) | hardware | ⏳ 🧑‍🔧 | — |
| 🟢 Small | <a id="f-018-t04"></a>F-018-T04 — Record the pump device check; fix what it found | 0.25 h | 0 h | 0.25 h | Planned | [F-018-T03](#f-018-t03) | — | hardware | ⏳ 🤖 | — |
| 🟢 Small | **Total** | 2.25 h | 0 h (0 of 4 steps recorded) | 0.25 h agent + 1.5 h owner | 1 of 4 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-018-t02"></a>F-018-T02 — The l298n actuator binding | 2 h | 0 h | Completed | [PR #29](https://github.com/voidbrain/Grover/pull/29) implementation |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-018.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-018-T02: [PR #29](https://github.com/voidbrain/Grover/pull/29) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="b-025"></a>[🐞 B-025](#top)

**README's agent registration curl is refused with 415**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: B-025-T01 — Correct README step 4's registration command (Implemented; verification pending).

| | |
|---|---|
| **Issue** | README, Deploying on a Raspberry Pi, step 4, registers the agent with curl -X POST localhost:8080/api/agents/pi-1/token, which sends no content-type; the hub refuses every POST without application/json with 415 (apps/hub/src/http.ts:95-99). Found 2026-12-13 while writing F-100's rotation commands |
| **Reproduce** | On a running hub: curl -s -o /dev/null -w '%{http_code}' -X POST localhost:8080/api/agents/pi-1/token prints 415 |
| **Check** | A failing test or command shows the README command refused, then README step 4 sends -H 'content-type: application/json' -d '{}' and the same command issues a token |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-025-t01"></a>B-025-T01 — Correct README step 4's registration command | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-025.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-025-T01: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### <a id="f-028"></a>[✨ F-028](#top)

**Timed switch: "spegni il ventilatore per 2 ore", reverted by the hub**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | [F-027-T02](#f-027-t02) | — | 🤖 | — | — |

💻 **→** Next: F-028-T04 — grover-v1 timed cases, Italian and English (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner decision 2026-11-26 in chat: "yes to both", including a timed switch in Grover ("spegni il ventilatore per 2 ore") via MCP behind NERV's approval. `grover_switch` takes only `actuatorId` and `on` (`apps/hub/src/mcp.ts`), so a timed request can only switch and leave it. The owner uses all modules in Italian. |
| **Reproduce** | Ask NERV "spegni il ventilatore per 2 ore": at best the fan goes off and stays off; nothing turns it back on. |
| **Check** | A written design (F-028-T01); the hub stores the timer and reverts on time even with NERV offline and after a hub restart, cancels on a later command, retries and alerts when the agent is offline (F-028-T02); `grover_switch` gains an optional bounded `durationMinutes`, still a hardware tool behind NERV's approval, with the timer shown and cancellable in the client (F-028-T03); grover-v1 cases in Italian and English (F-028-T04). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-028-t04"></a>F-028-T04 — grover-v1 timed cases, Italian and English | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | [F-027-T02](#f-027-t02) | — | app | 🤖 | [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟢 Small | **Total** | 4.5 h (4 of 5 steps) | 2 h (2 of 5 steps recorded) | 0.5 h | 4 of 5 completed | | | | | |

<details><summary>Done steps (4)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-028-t01"></a>F-028-T01 — Design the timed switch in docs/DESIGN.md | 0.5 h | 0.5 h (stated) | Completed | [PR #56](https://github.com/voidbrain/Grover/pull/56) plan |
| — | <a id="f-028-t02"></a>F-028-T02 — Hub timers: store, revert, cancel, restart | 2 h | 1.5 h (stated) | Completed | [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #108](https://github.com/voidbrain/Grover/pull/108) feature; [PR #109](https://github.com/voidbrain/Grover/pull/109) closed |
| — | <a id="f-028-t03"></a>F-028-T03 — MCP argument, REST and client: set, show and cancel a timer | 1.5 h | 0 h | Completed | [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #111](https://github.com/voidbrain/Grover/pull/111) implemented |
| — | <a id="f-028-t05"></a>F-028-T05 — Owner answers the four timed-switch questions | — | 0 h | Completed | [PR #99](https://github.com/voidbrain/Grover/pull/99); [PR #106](https://github.com/voidbrain/Grover/pull/106) |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-028.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-028-T01: [PR #56](https://github.com/voidbrain/Grover/pull/56) plan · F-028-T02: [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #108](https://github.com/voidbrain/Grover/pull/108) feature; [PR #109](https://github.com/voidbrain/Grover/pull/109) closed · F-028-T03: [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #111](https://github.com/voidbrain/Grover/pull/111) implemented · F-028-T04: [PR #56](https://github.com/voidbrain/Grover/pull/56) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented · F-028-T05: [PR #99](https://github.com/voidbrain/Grover/pull/99); [PR #106](https://github.com/voidbrain/Grover/pull/106). — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-030"></a>[✨ F-030](#top)

**Probe page readings chart with 🧱 bricks `bx-line-chart`**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-030-T02 — Agent looks at the probe page chart on Calvary, light and dark (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Follow-up to [F-029](work/records/F-029.md). While the plant page moved to 🧱 bricks `bx-line-chart`, the single-probe history page (`apps/client/src/app/probe-page.ts`) still drew an inline hand-coded SVG with no interactive readout, no local time axis, and no data-table text alternative. |
| **Reproduce** | Open `/probes/ec`: the chart is a hand-drawn `<svg>` with five value ticks and no time axis, point readout or data table. |
| **Check** | `apps/client/src/app/probe-page.ts` renders the readings chart through `bx-line-chart` with the phase target band, local wall-clock time axis and point labels (`localAxis`, `localStamp`), stats summary, and data-table disclosure; the old inline SVG code and CSS are removed; unit and Playwright e2e tests pass; `docs/STYLE-GUIDE.md` is updated; owner has checked the page in light and dark mode (`F-030-T02`). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-030-t02"></a>F-030-T02 — Agent looks at the probe page chart on Calvary, light and dark | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | bricks-adoption | [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work; [PR #110](https://github.com/voidbrain/Grover/pull/110) implemented |
| 🟢 Small | **Total** | 1.5 h | 0 h (0 of 2 steps recorded) | 0.5 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-030-t01"></a>F-030-T01 — Replace hand-drawn SVG in probe-page.ts with bricks bx-line-chart | 1 h | 0 h | Completed | [PR #79](https://github.com/voidbrain/Grover/pull/79) implemented and verified |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-030.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-030-T01: [PR #79](https://github.com/voidbrain/Grover/pull/79) implemented and verified · F-030-T02: [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work; [PR #110](https://github.com/voidbrain/Grover/pull/110) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-01 |
| Verification | Pending |
| Reviewed | 2026-12-01 |

</details>

---

### <a id="f-106"></a>[✨ F-106](#top)

**Reconcile Harness 14.2.0 -> 14.2.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-106-t01"></a>F-106-T01 — Copy the changed files from v14.2.1 and move the stamp | — | 0 h | Completed | [PR #152](https://github.com/voidbrain/Grover/pull/152) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-106.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-106-T01: [PR #152](https://github.com/voidbrain/Grover/pull/152) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-107"></a>[✨ F-107](#top)

**Reconcile Harness 14.2.1 -> 14.2.2**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.2 (2026-12-14) is a patch, released at agent speed: the copied tools/merge-when-green.mjs regenerates the archive recap in a merge train (B-177, which broke Bricks train #384) and, in an Angular project, tools/check-conventions.mjs skips files git ignores (B-176). This repository is on 14.2.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.2; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-107-t01"></a>F-107-T01 — Copy the changed files from v14.2.2 and move the stamp | — | 0 h | Completed | [PR #175](https://github.com/voidbrain/Grover/pull/175) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-107.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-107-T01: [PR #175](https://github.com/voidbrain/Grover/pull/175) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-108"></a>[✨ F-108](#top)

**Reconcile Harness 14.2.2 -> 14.4.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.3.0 and v14.4.0 (2026-12-15) are minors released at agent speed: the copied tools/guard.mjs refuses an unbriefed agent, a PR update and a manual merge in the Claude Code adapter (14.3.0); tools/new.mjs skips IDs on unmerged pushed branches and scans branches about 5x faster, tools/ci-status.mjs and tools/check-freshness.mjs read optional mainWorkflows, tools/merge-when-green.mjs reads a conflict again before the PR goes back, and tools/check-conventions.mjs treats declared public API and private apps correctly (14.4.0). This repository is on 14.2.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.4.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-108-t01"></a>F-108-T01 — Copy the changed files from v14.4.0 and move the stamp | — | 0 h | Completed | [PR #179](https://github.com/voidbrain/Grover/pull/179) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-108.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-108-T01: [PR #179](https://github.com/voidbrain/Grover/pull/179) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-109"></a>[✨ F-109](#top)

**Reconcile Harness 14.4.0 -> 14.5.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.5.0 (2026-12-15) is a minor released at agent speed: agent lanes free their installs (parallel-work.md "Free the lane's disk", the brief rule in tools/new.mjs), a new tools/worktree-sweep.mjs (npm run worktree:sweep; --check-disk is the free-disk guard), tools/install-deps.mjs refuses below disk.minFreeGB of free disk, and tools/check-freshness.mjs lists other worktrees holding installs (F-147). This repository is on 14.4.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-109-t01"></a>F-109-T01 — Copy the changed files from v14.5.0 and move the stamp | — | 0 h | Completed | [PR #180](https://github.com/voidbrain/Grover/pull/180) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-109.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-109-T01: [PR #180](https://github.com/voidbrain/Grover/pull/180) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-110"></a>[✨ F-110](#top)

**Reconcile Harness 14.5.0 -> 14.5.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.5.1 (2026-12-15) is a patch released at agent speed: the lander (tools/merge-when-green.mjs) lands ready PRs within ten rounds even while other listed PRs keep getting new heads, and docs/agents/parallel-work-landing.md says so (B-184). This repository is on 14.5.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-110-t01"></a>F-110-T01 — Copy the changed files from v14.5.1 and move the stamp | — | 0 h | Completed | [PR #181](https://github.com/voidbrain/Grover/pull/181) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-110.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-110-T01: [PR #181](https://github.com/voidbrain/Grover/pull/181) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-111"></a>[✨ F-111](#top)

**Reconcile Harness 14.5.1 -> 14.5.2**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.5.2 (2026-12-15) is a patch released at agent speed: 15 copied tools (archive-recap, backlog-dependencies, backlog-queue, check-audits, code-map, friction, maintenance, new, overlap, reconcile-preview, task-claims, usage-launch, verification, work-items, work-usage) compared import.meta.url with argv[1] without realpath, so started through a symlinked path they printed nothing and exited 0; they now compare real paths (B-186). This repository is on 14.5.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.2; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-111-t01"></a>F-111-T01 — Copy the changed files from v14.5.2 and move the stamp | — | 0 h | Completed | [PR #182](https://github.com/voidbrain/Grover/pull/182) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-111.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-111-T01: [PR #182](https://github.com/voidbrain/Grover/pull/182) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-112"></a>[✨ F-112](#top)

**Reconcile Harness 14.5.2 -> 14.8.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-112-T01 — Copy the changed files from v14.8.0, reconcile the adapted ones and move the stamp (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Harness v14.8.0 (2026-12-16) is out; this repository is on 14.5.2. 14.5.3-14.8.0 re-copy 18 tools (1 MiB buffer fixes, note fragments and style entries, the lander's gate and superseded-run rules, live-index record numbers), split records.md and parallel-work.md into records-json.md and parallel-work-tasks.md, and add the CI concurrency block |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile |
| **Check** | check-harness --strict matches v14.8.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-112-t01"></a>F-112-T01 — Copy the changed files from v14.8.0, reconcile the adapted ones and move the stamp | — | 0 h | 0.5 h | Implemented; verification pending | maintenance | [PR #184](https://github.com/voidbrain/Grover/pull/184) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-112.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-112-T01: [PR #184](https://github.com/voidbrain/Grover/pull/184) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

### <a id="b-031"></a>[🐞 B-031](#top)

**The hub's /mcp endpoint has no caller authentication of its own**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2 h agent + 0.25 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: B-031-T02 — Require a token for /mcp and the API, read-only scope for a model client (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Found while writing the threat map (F-024-T02): `/mcp` and the HTTP API accept any caller that passes the host and origin allowlist (`hostAllowed` in `apps/hub/src/http.ts`). The only other barrier is that the hub is reached through Tailscale. Every MCP tool, including `grover_run_pump`, `grover_switch`, `grover_feed_pot` and `grover_set_mode`, is open to whoever reaches the hub, with no token, no per-tool scope and no read-only mode for a model client. The agent-side limits still hold (pump cap, one pump at a time), so the effect is bounded, but a caller is not identified. |
| **Reproduce** | Read `apps/hub/src/http.ts` (`/mcp` route) and `apps/hub/src/mcp.ts`: no credential is checked. |
| **Check** | A decision, recorded here: either the hub accepts a token for `/mcp` and the API (and a read-only scope for a model client), or the owner accepts Tailscale as the only barrier and says so. A failing test first for whichever is chosen. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="b-031-t02"></a>B-031-T02 — Require a token for /mcp and the API, read-only scope for a model client | — | 0 h | 2 h | Implemented; verification pending | — | [B-031-T03](#b-031-t03) | app | 🤖 | [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) token, read-only scope, dashboard pairing, tests |
| 🟢 Small | <a id="b-031-t03"></a>B-031-T03 — Owner: make the tokens on the hub and pair each device once | — | 0 h | 0 h agent + 0.25 h owner | Planned | [B-031-T02](#b-031-t02) | — | app | ⏳ 🧑‍🔧 | [PR #164](https://github.com/voidbrain/Grover/pull/164) owner step |
| 🟡 Medium | **Total** | — | 0 h (0 of 3 steps recorded) | 2 h agent + 0.25 h owner | 1 of 3 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-031-t01"></a>B-031-T01 — Owner decides caller authentication for /mcp and the API | — | 0 h | Completed | [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) owner answer 2026-12-14 recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-031.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-031-T01: [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) owner answer 2026-12-14 recorded · B-031-T02: [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) token, read-only scope, dashboard pairing, tests · B-031-T03: [PR #164](https://github.com/voidbrain/Grover/pull/164) owner step. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-023"></a>[✨ F-023](#top)

**Axe accessibility pass per main route in the browser suite**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 4 h | — | — | 🤖 | — | — |

💻 **→** Next: F-023-T01 — Axe pass per main route in the Playwright e2e (Implemented; verification pending).

| | |
|---|---|
| **Issue** | NERV, bricks and openbando run axe in browser tests; Grover has no accessibility check beyond contrast, so a missing label, a keyboard trap or a bad ARIA role would pass CI. The Playwright suite exists (`e2e/dashboard.spec.ts`) but is not in CI (dormant check T3 of the 2026-11-26 sweep, "already known"). Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 13; class A item A10; missing practice M12. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 17). |
| **Reproduce** | Read the CI workflow and the test scripts of Grover: no axe run. Main routes: `/`, `probes/:id`, `rooms/:id/map`, `plants/:id`, `setup`, `setup/rooms/:id`, `setup/calendars/:id`, `setup/plants`. |
| **Check** | One axe pass per main route (`/`, `probes/:id`, `rooms/:id/map`, `plants/:id`, `setup`, `setup/rooms/:id`, `setup/calendars/:id`, `setup/plants`) fails on serious and critical violations and reports moderate ones, proved by a seeded-violation fixture that fails first (F-023-T01); CI runs it on every PR (F-023-T02). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-023-t01"></a>F-023-T01 — Axe pass per main route in the Playwright e2e | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | — | [F-023-T02](#f-023-t02) | maintenance | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented |
| 🟡 Medium | <a id="f-023-t02"></a>F-023-T02 — Put the e2e suite, with axe, into CI | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | [F-023-T01](#f-023-t01) | — | maintenance | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded |
| 🟡 Medium | **Total** | 4 h | 0 h (0 of 2 steps recorded) | 4 h | 0 of 2 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-023.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-023-T01: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented · F-023-T02: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #178](https://github.com/voidbrain/Grover/pull/178) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-024"></a>[✨ F-024](#top)

**Threat map with the NERV checker**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 1.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-024-T02 — Write the threat map (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Grover: an agent app: the hub reads probe data and an LLM-facing MCP server is planned (nerv:F-123), so external input can reach a model or a tool. NERV keeps a threat map (OWASP Agentic, LLM and MCP top 10 rows, each citing a test or a gap record) and a checker (`tools/check-threat-map.mjs`, `docs/security/agentic-threats.md`); no other repository has either. NERV's map still cites closed records as gaps (report N6), so the checker here also fails on a gap that cites a closed record. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 10; class B item B1; N6. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 18). |
| **Reproduce** | Search Grover for a threat map or a security page naming prompt injection, tool or key misuse: none. |
| **Check** | A short threat map lists each applicable Agentic, LLM and MCP top 10 risk with the test or the gap record that covers it, and a checker in CI fails on a row without either and on a gap that cites a closed record (F-024-T01, F-024-T02). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-024-t02"></a>F-024-T02 — Write the threat map | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | maintenance | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #156](https://github.com/voidbrain/Grover/pull/156) implementation |
| 🟡 Medium | **Total** | 2.5 h | 0 h (0 of 2 steps recorded) | 1.5 h | 1 of 2 completed | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-024-t01"></a>F-024-T01 — Threat-map checker with the closed-gap rule | 1 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #145](https://github.com/voidbrain/Grover/pull/145) implemented; awaiting CI |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-024.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-024-T01: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #145](https://github.com/voidbrain/Grover/pull/145) implemented; awaiting CI · F-024-T02: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #156](https://github.com/voidbrain/Grover/pull/156) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-029"></a>[✨ F-029](#top)

**Use the 🧱 bricks charts: probe readings, feeds and doses, plant report**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 1.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-029-T03 — Update the Calvary hub to the merged main (Planned).

| | |
|---|---|
| **Issue** | Owner request 2026-11-26 (late evening): bricks plans shared chart components (line, bar, stacked bar, donut) in 🧱 bricks:F-014; Grover is a consumer and owns its adoption here. Grover draws its plant chart by hand (`apps/client/src/app/plant/plant-chart.ts`, SVG) and is on `@voidbrain/bricks` 0.1.0. Waits on the bricks release with the charts (bricks:F-014-T07). |
| **Reproduce** | `apps/client/src/app/plant/plant-chart.ts` draws readings, target bands and markers in its own SVG; feeds and doses show as lists only. |
| **Check** | Grover is on the bricks release with the charts; the plant page's readings chart is a bricks line chart with the same bands and markers and plant-chart.ts is removed with its tests (F-029-T01); feeds and doses per day show as a bricks bar or stacked bar chart (F-029-T02); e2e and axe pass in light and dark (axe arrives with F-023); Calvary is updated (F-029-T03) and the owner has looked at the page there (F-029-T04). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-029-t03"></a>F-029-T03 — Update the Calvary hub to the merged main | 0.25 h | 0 h | 0.25 h | Planned | — | [F-029-T04](#f-029-t04) | bricks-adoption | — |
| 🟢 Small | <a id="f-029-t05"></a>F-029-T05 — Drop the local-time shift: bx-line-chart timeZone local | — | 0 h | 1 h | Implemented; verification pending | — | — | bricks-adoption | [PR #142](https://github.com/voidbrain/Grover/pull/142) recorded; [PR #151](https://github.com/voidbrain/Grover/pull/151); [PR #165](https://github.com/voidbrain/Grover/pull/165) localStamp kept, owner decides; [PR #163](https://github.com/voidbrain/Grover/pull/163) closing sweep 2026-12-14 |
| 🟢 Small | <a id="f-029-t04"></a>F-029-T04 — Agent looks at the plant page charts on Calvary, light and dark | 0.25 h | 0 h | 0.25 h | Planned | [F-029-T03](#f-029-t03) | — | bricks-adoption | [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work |
| 🟡 Medium | **Total** | 3.5 h (4 of 5 steps) | 0 h (0 of 5 steps recorded) | 1.5 h | 2 of 5 completed | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-029-t01"></a>F-029-T01 — Upgrade bricks and replace plant-chart.ts with the bricks line chart | 2 h | 0 h | Completed | [PR #71](https://github.com/voidbrain/Grover/pull/71) plan |
| — | <a id="f-029-t02"></a>F-029-T02 — Feeds and doses per day as a bricks bar or stacked bar chart | 1 h | 0 h | Completed | [PR #71](https://github.com/voidbrain/Grover/pull/71) plan |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-029.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-029-T01: [PR #71](https://github.com/voidbrain/Grover/pull/71) plan · F-029-T02: [PR #71](https://github.com/voidbrain/Grover/pull/71) plan · F-029-T04: [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work · F-029-T05: [PR #142](https://github.com/voidbrain/Grover/pull/142) recorded; [PR #151](https://github.com/voidbrain/Grover/pull/151); [PR #165](https://github.com/voidbrain/Grover/pull/165) localStamp kept, owner decides; [PR #163](https://github.com/voidbrain/Grover/pull/163) closing sweep 2026-12-14. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-032"></a>[✨ F-032](#top)

**Timed switch holds across a schedule edge**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 2.5 h agent + 0.25 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-032-T01 — Hold the timed state across a schedule edge, test first (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Found 2026-12-06 building F-028-T02: owner answer 2 on the timed switch (docs/DESIGN.md, "Timed switch") is "timer holds": a schedule start or end inside the timed period must not cancel it. The hub owns the timer, but the agent acts on its window edges and knows nothing of it, so a window that starts or ends during the timed period still switches the actuator at its edge. |
| **Reproduce** | Fan with a window from 06:00; at 05:00 switch it off for 2 hours (F-028-T02, `Commands.switch` with `durationMinutes`): at 06:00 the agent's window edge switches it on. |
| **Check** | During an open timer the actuator stays in the timed state across a window edge, on the agent too while the hub is down; the revert still follows the schedule at its time; a test with a window edge inside the timed period; `PROTOCOL_VERSION` bumped if the agent learns of timers. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-032-t01"></a>F-032-T01 — Hold the timed state across a schedule edge, test first | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-032-T02](#f-032-t02), [F-032-T03](#f-032-t03) | app | 🤖 | [PR #108](https://github.com/voidbrain/Grover/pull/108) recorded; [PR #159](https://github.com/voidbrain/Grover/pull/159) timer in the config, protocol 7 |
| 🟢 Small | <a id="f-032-t03"></a>F-032-T03 — A direct command overrides dark; a timer never does | 1 h | 0 h | 1 h | Implemented; verification pending | [F-032-T01](#f-032-t01) | [F-032-T02](#f-032-t02) | app | 🤖 | [PR #166](https://github.com/voidbrain/Grover/pull/166) implemented |
| 🟢 Small | <a id="f-032-t02"></a>F-032-T02 — Owner updates the hub and the tent Pi agent to protocol 7 | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-032-T01](#f-032-t01), [F-032-T03](#f-032-t03) | — | app | ⏳ 🧑‍🔧 | [PR #159](https://github.com/voidbrain/Grover/pull/159) recorded |
| 🟡 Medium | **Total** | 2.5 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 2.5 h agent + 0.25 h owner | 0 of 3 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-032.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-032-T01: [PR #108](https://github.com/voidbrain/Grover/pull/108) recorded; [PR #159](https://github.com/voidbrain/Grover/pull/159) timer in the config, protocol 7 · F-032-T02: [PR #159](https://github.com/voidbrain/Grover/pull/159) recorded · F-032-T03: [PR #166](https://github.com/voidbrain/Grover/pull/166) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-06 |
| Verification | Pending |
| Reviewed | 2026-12-06 |

</details>

---

### <a id="f-033"></a>[✨ F-033](#top)

**Reconcile to the current 🦺 Harness release, with built backlog views**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟡 Medium | 3 h | `project-harness:F-139-T04`, `project-harness:F-140-T01` | — | 🤖 | — | — |

💻 **→** Next: F-033-T01 — Reconcile to the current Harness release, with built backlog views (Implemented; verification pending).

| | |
|---|---|
| **Issue** | 🦺 Harness F-140 (NERV owner 2026-12-10, "yes"): every project stops committing docs/BACKLOG.md and builds it on the backlog-views branch, so parallel PRs no longer conflict on it; this project is on Harness 10.27.0, and built views arrive with its reconcile. |
| **Reproduce** | `npm run check:freshness` reports the harness release behind. |
| **Check** | `F-033-T01`: reconciled to the release that ships project-harness:F-140-T01 (APPLY.md, Reconciling); docs/BACKLOG.md no longer tracked, ignored, and published on backlog-views; check:fast and the tests pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | PRs |
|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-033-t01"></a>F-033-T01 — Reconcile to the current Harness release, with built backlog views | 3 h | 0 h | 3 h | Implemented; verification pending | `project-harness:F-139-T04`, `project-harness:F-140-T01` | — | [PR #115](https://github.com/voidbrain/Grover/pull/115) recorded; [PR #116](https://github.com/voidbrain/Grover/pull/116) recorded; [PR #117](https://github.com/voidbrain/Grover/pull/117) recorded; [PR #118](https://github.com/voidbrain/Grover/pull/118) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #123](https://github.com/voidbrain/Grover/pull/123) Harness 13.2.0; [PR #124](https://github.com/voidbrain/Grover/pull/124) Harness 14.0.0; [PR #128](https://github.com/voidbrain/Grover/pull/128) reconciliation sweep: implemented in part |
| 🟡 Medium | **Total** | 3 h | 0 h (0 of 1 steps recorded) | 3 h | 0 of 1 completed | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-033.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-033-T01: [PR #115](https://github.com/voidbrain/Grover/pull/115) recorded; [PR #116](https://github.com/voidbrain/Grover/pull/116) recorded; [PR #117](https://github.com/voidbrain/Grover/pull/117) recorded; [PR #118](https://github.com/voidbrain/Grover/pull/118) reconciled to 13.1.1: records as JSON, built views, required checks; UI baseline waits on project-harness:F-139-T04; audit.enforce stays off (audit overdue); [PR #123](https://github.com/voidbrain/Grover/pull/123) Harness 13.2.0; [PR #124](https://github.com/voidbrain/Grover/pull/124) Harness 14.0.0; [PR #128](https://github.com/voidbrain/Grover/pull/128) reconciliation sweep: implemented in part. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Adopt 🧱 bricks in the client**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟣 Very large | 14 h agent + 0.5 h owner | `bricks:F-077-T01`, `bricks:F-003-T02`, `bricks:F-003-T04`, `bricks:F-003-T06`, `bricks:F-003-T05` | — | ⏳ | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-020-T03 — Primitives: buttons, inputs, selects, switch and badges (Planned).

| | |
|---|---|
| **Issue** | `apps/client` (Angular 22) styles and builds every control itself: its own tokens in `src/styles.scss`, global buttons, fields, switch and segmented control, and per-page cards and tiles. The solution's shared Angular UI library 🧱 bricks (`voidbrain/bricks`, package `@voidbrain/bricks`: tokens primitive → semantic → component, themes base, plain and eva, foundations, components, patterns, genUI surfaces, a live-view helper) is being built (coordinator [coordinator:F-012](https://github.com/voidbrain/coordinator/blob/main/docs/BACKLOG.md#f-012)). Owner request 2026-11-25. Rules: Grover restyles by theme, never by overriding a bricks component; a component joins bricks only once a project needs it; one-offs stay here. |
| **Reproduce** | `apps/client/src/styles.scss` defines `--bg`, `--surface`, `--accent`, `--ok`/`--warn`/`--bad`, radii, spacing and font locally; `package.json` has no `@voidbrain/bricks`. |
| **Check** | The client pins one `@voidbrain/bricks` release and takes its tokens with a Grover theme (light and dark, the current green palette); every piece mapped below uses its bricks token, component or pattern, with no local override of a bricks component; Grover-only pieces stay and are listed in `docs/STYLE-GUIDE.md`; each generic piece bricks lacked is a merged bricks PR that the client then uses; client specs, build and CI pass; the owner's look on phone and desktop. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-020-t03"></a>F-020-T03 — Primitives: buttons, inputs, selects, switch and badges | 3 h | 0 h | 3 h | Planned | `bricks:F-077-T01` | [F-020-T04](#f-020-t04) | bricks-adoption | ⏳ 🤖 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) queue 2026-12-15: skipped, bricks gap recorded; [PR #183](https://github.com/voidbrain/Grover/pull/183) skipped, waits on bricks:F-077-T01 |
| 🟡 Medium | <a id="f-020-t04"></a>F-020-T04 — Setup pages: form field, data table, card and confirm dialog | 3 h | 0 h | 3 h | Planned | [F-020-T03](#f-020-t03), `bricks:F-003-T02`, `bricks:F-003-T04`, `bricks:F-003-T06` | [F-020-T05](#f-020-t05) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t05"></a>F-020-T05 — Dashboard and room card: card, status rows, empty state, dialog | 3 h | 0 h | 3 h | Planned | [F-020-T04](#f-020-t04), `bricks:F-003-T04`, `bricks:F-003-T05` | [F-020-T06](#f-020-t06) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t06"></a>F-020-T06 — Plant page, probe page and rig map on bricks | 2 h | 0 h | 2 h | Planned | [F-020-T05](#f-020-t05) | [F-020-T07](#f-020-t07) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t07"></a>F-020-T07 — Contribute segmented control and stat tile to bricks, then use them | 3 h | 0 h | 3 h | Planned | [F-020-T06](#f-020-t06) | [F-020-T08](#f-020-t08) | bricks-adoption | ⏳ 🤖 | — |
| 🟢 Small | <a id="f-020-t08"></a>F-020-T08 — Owner: look at the client on bricks, phone and desktop | 0 h | 0 h | 0 h agent + 0.5 h owner | Planned | [F-020-T07](#f-020-t07) | — | bricks-adoption | ⏳ 🧑‍🔧 | — |
| 🟣 Very large | **Total** | 17 h (8 of 9 steps) | 0 h (0 of 9 steps recorded) | 14 h agent + 0.5 h owner | 3 of 9 completed | | | | | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-020-t01"></a>F-020-T01 — Check the bricks mapping against its first release | 1 h | 0 h | Completed | [PR #41](https://github.com/voidbrain/Grover/pull/41) mapping check |
| — | <a id="f-020-t02"></a>F-020-T02 — Pin @voidbrain/bricks and adopt its tokens with a Grover theme | 2 h | 0 h | Completed | [PR #42](https://github.com/voidbrain/Grover/pull/42) tokens and Grover theme |
| — | <a id="f-020-t09"></a>F-020-T09 — Move the client from bricks 0.5.0 to the current release | — | 0 h | Completed | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #142](https://github.com/voidbrain/Grover/pull/142) bricks 0.33.0 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #41](https://github.com/voidbrain/Grover/pull/41) mapping check · F-020-T02: [PR #42](https://github.com/voidbrain/Grover/pull/42) tokens and Grover theme · F-020-T03: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) queue 2026-12-15: skipped, bricks gap recorded; [PR #183](https://github.com/voidbrain/Grover/pull/183) skipped, waits on bricks:F-077-T01 · F-020-T09: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #142](https://github.com/voidbrain/Grover/pull/142) bricks 0.33.0. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-25 |
| Verification | Pending |
| Reviewed | 2026-12-06 |

</details>

---

### <a id="f-017"></a>[✨ F-017](#top)

**Nutrient colours: each supply tank in its nutrient's real colour**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h agent + 0.25 h owner | — | — | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/dev-stack.md#nutrient-colours) F-017-T03 — Owner picks the nutrient colours (Ready).

| | |
|---|---|
| **Issue** | The old app gave each nutrient (Doses page) a colour matching the real product, so doses read at a glance. The new tanks (water, grow, micro, bloom, ripen, pH down) have no colour. Requested by the owner on 2026-11-24 ("colours are nice because they rely on real nutrient colour"). |
| **Reproduce** | `npm run dev`: supply tanks, their pumps and doses show no colour. |
| **Check** | Each supply tank has a colour chosen in Setup (a palette of nutrient-like colours plus a custom value, with defaults per role), stored with the tent (a migration), and used for the tank, its pump, dose bars and chart series; text on a colour keeps STYLE-GUIDE contrast in both themes. A client spec covers the editor. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-017-t03"></a>F-017-T03 — Owner picks the nutrient colours | 0 h | 0 h | 0 h agent + 0.25 h owner | Ready | — | [F-017-T04](#f-017-t04) | app | [🧑‍🔧](acceptance/dev-stack.md#nutrient-colours) | — |
| 🟢 Small | <a id="f-017-t04"></a>F-017-T04 — Record the colour choice; fix what it found | 0.25 h | 0 h | 0.25 h | Planned | [F-017-T03](#f-017-t03) | — | app | ⏳ 🤖 | — |
| 🟢 Small | **Total** | 3.25 h | 0 h (0 of 4 steps recorded) | 0.25 h agent + 0.25 h owner | 2 of 4 completed | | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-017-t01"></a>F-017-T01 — A colour per supply tank, stored with the tent | 1 h | 0 h | Completed | [PR #28](https://github.com/voidbrain/Grover/pull/28) implementation |
| — | <a id="f-017-t02"></a>F-017-T02 — Colour editor and colours on tanks, pumps, dose bars and charts | 2 h | 0 h | Completed | [PR #28](https://github.com/voidbrain/Grover/pull/28) implementation |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-017.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-017-T01: [PR #28](https://github.com/voidbrain/Grover/pull/28) implementation · F-017-T02: [PR #28](https://github.com/voidbrain/Grover/pull/28) implementation. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="f-019"></a>[✨ F-019](#top)

**Install Grover as a web app on the phone**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-019.md) F-019-T03 — Owner installs the app on the phone (Ready).

| | |
|---|---|
| **Issue** | The client is a plain web page: it cannot be added to the home screen as an app with its own icon and window. The owner asked on 2026-11-24 ("can be installed as webapp? notifications?"), and said notifications will be handled by NERV. |
| **Reproduce** | Open the client over `tailscale serve` on a phone: the browser offers only a bookmark, no install. |
| **Check** | A web app manifest (name, short name, icons from the favicon's design, theme colours from the STYLE-GUIDE tokens, `display: standalone`, start URL `/`) and a service worker that caches the app shell, so the installed app opens and shows the last snapshot (the client already caches it) while the hub is unreachable; API calls are never served from the cache. Installable from Chrome and Safari over the HTTPS `tailscale serve` address. No push notifications: alerts reach the owner through NERV (F-008). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-019-t03"></a>F-019-T03 — Owner installs the app on the phone | 0 h | 0 h | 0 h agent + 0.25 h owner | Ready | app | [🧑‍🔧](work/records/F-019.md) | — |
| 🟢 Small | **Total** | 2.5 h | 0 h (0 of 3 steps recorded) | 0.25 h owner | 2 of 3 completed | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-019-t01"></a>F-019-T01 — Web app manifest and icons | 1 h | 0 h | Completed | [PR #31](https://github.com/voidbrain/Grover/pull/31) implementation and review fixes |
| — | <a id="f-019-t02"></a>F-019-T02 — Service worker for the app shell | 1.5 h | 0 h | Completed | [PR #31](https://github.com/voidbrain/Grover/pull/31) implementation and review fixes |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-019.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-019-T01: [PR #31](https://github.com/voidbrain/Grover/pull/31) implementation and review fixes · F-019-T02: [PR #31](https://github.com/voidbrain/Grover/pull/31) implementation and review fixes. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

</details>

---

### <a id="f-025"></a>[✨ F-025](#top)

**Second-platform CI: an arm64 job for the Pi agent**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](https://github.com/voidbrain/Grover/settings/branches) F-025-T02 — Owner adds agent-arm64 to the required checks of main (Planned).

| | |
|---|---|
| **Issue** | The Grover agent runs on a Raspberry Pi (arm64), while CI runs on Ubuntu x64 only, so a native-module or architecture difference reaches the Pi unseen. NERV runs Windows and macOS jobs; no other repository tests a second platform. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), inventory 11; class B item B2. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 20). |
| **Reproduce** | Read `.github/workflows/ci.yml`: every job has `runs-on: ubuntu-latest`. |
| **Check** | An `ubuntu-24.04-arm` job installs dependencies and runs the `apps/agent` tests on every PR, and a job failure fails CI (F-025-T01). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-025-t02"></a>F-025-T02 — Owner adds agent-arm64 to the required checks of main | — | 0 h | 0 h agent + 0.25 h owner | Planned | hardware | [🧑‍🔧](https://github.com/voidbrain/Grover/settings/branches) | — |
| 🟢 Small | **Total** | 1 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0.25 h owner | 1 of 2 completed | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-025-t01"></a>F-025-T01 — arm64 CI job for apps/agent | 1 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-025.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-025-T01: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-031"></a>[✨ F-031](#top)

**Ended plant state: history without a harvest**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | — | — | — | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-031.md) F-031-T02 — Owner checks ended plant state on Calvary and optionally updates legacy stopgap plants (Planned).

| | |
|---|---|
| **Issue** | Owner request 2026-11-28 ("b later"): nine legacy plants were closed with last-recorded-date harvests as a stopgap because Grover only knew `harvestedOn`. A plant that died, was culled, or ended historically without a harvest needs an explicit ended state (`endedOn`) that frees its pot, keeps its history, and never pretends it was harvested. |
| **Reproduce** | A plant can only leave a pot and move to history by setting `harvestedOn`; there is no way to end a plant without recording a harvest. |
| **Check** | `Plant` supports `endedOn` (mutually exclusive with `harvestedOn`, cannot precede `startedOn` or `placedOn`); SQLite migration 10 adds `plants.ended_on`; `POST /api/plants/:id/end` frees the pot, keeps pot/report history, blocks further cycle actions, and removes the plant from MCP `growingOnly` / active pot overview; `PlantReports` stops at `endedOn`, emits an `ended` marker, and drops live pot alerts; the UI offers **End** on growing plants, shows **Ended (no harvest)** in the editor and plant page, and lists ended plants alongside harvested ones under **Past plants**; live hub data is untouched; tests across contracts, hub, HTTP+MCP e2e, and client pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | Who | PRs |
|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-031-t02"></a>F-031-T02 — Owner checks ended plant state on Calvary and optionally updates legacy stopgap plants | — | 0 h | 0 h agent + 0.25 h owner | Planned | app | [🧑‍🔧](work/records/F-031.md) | — |
| 🟢 Small | **Total** | 2 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0.25 h owner | 1 of 2 completed | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-031-t01"></a>F-031-T01 — Add endedOn plant state across contracts, migration 10, hub, MCP and client UI | 2 h | 0 h | Completed | [PR #80](https://github.com/voidbrain/Grover/pull/80) implemented and verified |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-031.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-031-T01: [PR #80](https://github.com/voidbrain/Grover/pull/80) implemented and verified. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-100"></a>[✨ F-100](#top)

**Rotation date for the agent MQTT tokens**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h agent + 0.5 h owner | — | — | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](work/records/F-100.md) F-100-T01 — Owner reads the issue dates and rotates the agent tokens (Planned).

| | |
|---|---|
| **Issue** | Each agent authenticates to the hub's MQTT broker with a token the hub issues (POST /api/agents/<id>/token, only its hash stored); no file records when the tokens were issued or last rotated, and nothing reminds anyone to rotate them (coordinator CREDENTIALS: last rotation unknown; 2026-12-13 gap review proposal 16, repeats G4, accepted by the owner in chat, "accept all") |
| **Reproduce** | git grep -n -i rotat -- docs README.md finds no rotation date; the hub's agents.created_at keeps only the first issue, because issuing again updates token_hash only (apps/hub/src/store.ts:678) |
| **Check** | Each agent token's last rotation date is recorded in this record, and the next rotation is an owner step with notBefore 90 days after it, so check:freshness names it when it is due |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-100-t01"></a>F-100-T01 — Owner reads the issue dates and rotates the agent tokens | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-100-T02](#f-100-t02) | maintenance | [🧑‍🔧](work/records/F-100.md) | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 |
| 🟢 Small | <a id="f-100-t02"></a>F-100-T02 — Record the rotation date and move the next reminder | — | 0 h | 0.25 h | Planned | [F-100-T01](#f-100-t01) | [F-100-T03](#f-100-t03) | maintenance | ⏳ 🤖 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 |
| 🟢 Small | <a id="f-100-t03"></a>F-100-T03 — Owner rotates the agent tokens again (90-day reminder) | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-100-T02](#f-100-t02), not before 2027-03-13 | — | maintenance | ⏳ 🧑‍🔧 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 |
| 🟢 Small | **Total** | — | 0 h (0 of 3 steps recorded) | 0.25 h agent + 0.5 h owner | 0 of 3 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-100.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-100-T01: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 · F-100-T02: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 · F-100-T03: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

## Other changes

**Reconciliation, 2026-12-05 (main `87c13fe`).** PRs #76–#103 merged on green CI; ten records closed on agent tries and merged fixes (F-006, F-007, F-011, F-013, B-012, B-018–B-022); B-023 opened for the Dependabot alerts.

Earlier entries: [reconciliation log](archive/reconciliation-2026.md).

## How to use this file

| Status | Requirements | Next statuses and conditions | Priority cue |
|---|---|---|---|
| **🔴 Open** | Reproducible bug or agreed capability; scope and next action recorded. | - **Investigate** if cause/scope is uncertain<br>- **Implemented** when code is complete<br>- **Blocked** if a named dependency prevents progress<br>- **Closed** if cancelled/superseded, with reason. | Coloured |
| **🟠 Investigate** | Report and unanswered question recorded; next diagnostic identified. | - **Open** when scope/cause is established<br>- **Implemented** when fixed<br>- **Blocked** if evidence/dependency is unavailable<br>- **Closed** if duplicate/not reproducible after documented investigation, with reason. | Coloured |
| **🟡 Implemented** | Code exists; required verification remains pending. | - **Verified** when all acceptance checks pass (automated ones: the merged PR's green CI run)<br>- Open or Investigate if a check fails<br>- **Blocked** if a required check cannot proceed. | Coloured |
| **🟢 Verified** | All acceptance checks passed; date, method and evidence recorded, including human/device checks when required. | - **Closed** when no action remains and resolution is recorded<br>- **Open** or **Investigate** if new evidence invalidates verification. Do not leave completed items here indefinitely. | Coloured |
| **🟣 Blocked** | Specific blocker, affected work/check and resume condition recorded. | - Return to **Open**, **Investigate** or **Implemented** when unblocked<br>- **Verified** only after all checks pass<br>- **Closed** if cancelled/superseded, with reason. | Grey ◻️ |
| **🔵 Closed** | Resolution recorded and item archived. | - **Open** or **Investigate** if reopened by new evidence<br>Retain ID, original Opened date and historical closure record. | Grey ◻️ |

Follow [Backlog rules](BACKLOG-RULES.md) for updating records, reconciling PR/CI evidence, stale-state review, closure/archiving, human dependencies and table validation. Preserve stable IDs and existing user edits.

Each item shows its ID and title, a summary table (status with its colour, priority, effort size; with source-owned records also remaining time, Depends on, Unlocks and Procedures and Decisions, 🧑 where the record or one of its ready steps waits on that kind of human action), the human or next action, and Issue / Reproduce / Check. Expand the closed details for next actions, estimate rationale, PR history, dates and verification. Effort, from the remaining agent hours (owner time apart): 🟢 Small ≤1 h · 🟡 Medium ≤4 h · 🔴 Large ≤8 h · 🟣 Very large more; work still estimated in days: 🟢 Small ≤1 day · 🟡 Medium 2–3 days · 🔴 Large ≥4 days. Status and verification evidence describe progress; effort is an estimate of work still required. A `---` line ends every item.
