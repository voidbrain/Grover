# <a id="top"></a>Grover backlog

Current work ledger, reviewed 23 December 2026 against main `912508d`. Closing sweep #219: PRs #191–#218 green. Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 50.75 h agent + 11.25 h owner across 54 open steps of 18 features and 9 other records. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="b-047"></a>[🐞 B-047](#top)

**An output that fails to switch off is answered as switched off, and nobody is alerted**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Actuators.turnOff (apps/agent/src/actuators.ts) keeps a failed switch-off to itself: the slot stays on and stuck, but switch() and allOff() return normally. So a switch-off command and Stop all are acknowledged ok, a timed switch is closed as 'reverted: off' (apps/hub/src/timers.ts), and the watchdog's fault says 'switched off by the watchdog' on every tick although its retry failed too (watchdog() returns the ids it tried, not those it switched off). A fault is only shown for a moment in an open app; no alert is raised, so NERV and Web Push say nothing. The status does list the output as on. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan switched on, then a driver whose set(false) throws: execute switch off and stop_all both answer ok: true, the fan stays on, and two ticks log 'had failed to switch off: switched off by the watchdog' twice. |
| **Check** | Failing tests committed first: a switch-off or Stop all that leaves an output on is answered as failed and names it; the timed switch stays open and is retried; the watchdog's fault says what really happened and is not repeated every second; an alert names the output until it is off, for the client, NERV and Web Push; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-047-t01"></a>B-047-T01 — Failing tests first, then report a failed switch-off as failed and raise an alert until it is off | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-047.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-047-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-048"></a>[🐞 B-048](#top)

**A settings change forgets an output that would not switch off**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Actuators.load (apps/agent/src/actuators.ts) runs allOff, then drops every slot, a stuck one too, and makes new ones that count as off; the switch-off it tries on a new slot has its error swallowed. After a settings change that touches the hardware (a new name is enough), an output that failed to switch off is no longer reported on, the watchdog no longer retries it and other pumps may run beside it. An actuator removed from the settings is forgotten the same way. On the Pi, opening the driver again writes off once more first, so the fault must last until then; a removed actuator does not get even that write. DESIGN.md (Safety) promises a retry on every tick. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a pump whose set(false) throws at the end of its run: it is stuck and reported on. Send the same config with the pump renamed: active is empty, stuckPump() is null and the relay is still on; once the relay answers again, a tick does not switch it off. The same with a fan removed from the config. |
| **Check** | Failing tests committed first: an output that failed to switch off stays reported on and is retried on every tick through a settings change, renamed, rewired or removed, until it is off; no pump runs meanwhile; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-048-t01"></a>B-048-T01 — Failing tests first, then keep an output that would not switch off through a settings change | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-048.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-048-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-005"></a>[✨ F-005](#top)

**Deploy hub and agent on the Pi behind Tailscale**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟣 Blocked | ◻️ P2 | 🟢 Small | 0.5 h agent + 1 h owner | — | [F-003-T02](#f-003-t02), [F-018-T03](#f-018-t03), [F-032-T02](#f-032-t02), [F-100-T01](#f-100-t01), [F-117-T03](#f-117-t03) | ⏳ | 🧑‍🔧 | — |

🧑 **→** Next: [🧑‍🔧](acceptance/pi-deploy.md) F-005-T04 — Owner installs the agent on a small second Pi in the tent (later) (Planned).

| | |
|---|---|
| **Issue** | systemd units and deploy steps exist (`deploy/`, README) but have not been run on a Pi: the hub goes on Calvary (NERV-03), the agent on a small second Pi in the tent. |
| **Reproduce** | README, "Deploying on a Raspberry Pi", steps 1 to 6. |
| **Check** | The hub starts at boot on Calvary and the agent on the tent Pi; `https://<pi>.<tailnet>.ts.net` opens the dashboard from a phone on the tailnet and not from outside it; NERV lists the Grover tools at `/mcp`. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who |
|---|---|---|---|---|---|---|---|---|:---:|
| 🟢 Small | <a id="f-005-t04"></a>F-005-T04 — Owner installs the agent on a small second Pi in the tent (later) | 0 h | 0 h | 0 h agent + 1 h owner | Planned | — | [F-003-T02](#f-003-t02), [F-005-T03](#f-005-t03), [F-018-T03](#f-018-t03), [F-032-T02](#f-032-t02), [F-100-T01](#f-100-t01), [F-117-T03](#f-117-t03) | hardware | [🧑‍🔧](acceptance/pi-deploy.md) |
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
| Reviewed | 2026-12-23 |

</details>

---

### <a id="f-003"></a>[✨ F-003](#top)

**Hardware bring-up on the Raspberry Pi**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟣 Blocked | ◻️ P1 | 🟡 Medium | 2.25 h agent + 4.5 h owner | [F-005-T04](#f-005-t04) | [F-004-T02](#f-004-t02) | ⏳ | ⏳ 🧑‍🔧 | 🤔 |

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
| Reviewed | 2026-12-23 |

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

### <a id="b-043"></a>[🐞 B-043](#top)

**An agent that loses its tent gets no new config: its outputs keep running and Stop all cannot reach them**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔺 P1 | 🟡 Medium | 3 h | — | — | 🤖 | — | — |

💻 **→** Next: B-043-T01 — Failing test first, then tell an agent that lost its tent to switch everything off and run nothing (Implemented; verification pending).

| | |
|---|---|
| **Issue** | When a tent is given to another agent or to none, AgentLink.buildConfig (apps/hub/src/agents.ts) returns null for the agent that had it and publishConfig sends nothing. That agent keeps its old config, on disk too, and goes on running it: an output that was on stays on, its schedules keep switching the tent's lights, fans and loops, also after a restart. Its scheduled pump runs continue too (agent.ts, runTick), so a pump wired to both Pis could run twice, once for each agent: the run cap and one-pump-at-a-time hold per agent, not across two. Commands, Stop all included, go to the tent's current agent, so the hub has no way to switch the old agent's outputs off while it has no tent. The agent's own limits still hold (run caps, one pump at a time, watchdog), but lights, fans and loops have no run cap. The dashboard still calls its config current. Because it never switches off, the late off B-042 stores may never come. Deleting an agent revokes its token, so it cannot be reached either (code read, not run). |
| **Reproduce** | Seen 2026-12-22 on mock drivers (real hub, mock agent pi-1, branch of #210): switch the fan of grow-1 on, PUT /api/rooms/grow-1 with agentId pi-2. 1.5 s later pi-1 still has its 16 actuators and the fan on, and its view says configCurrent true with no room; POST /api/rooms/grow-1/stop answers 503 "agent pi-2 is offline" and pi-1's fan stays on; after a restart of pi-1 the fan is on again from its cached config. Not checked on a real Pi. |
| **Check** | Failing tests committed first (real hub, mock agent), then: an agent that loses its tent is told "no tent", switches everything off, runs no schedule, forgets its saved config and confirms, at once or when it reconnects; an old agent that is offline or does not confirm raises a warning in every app language until it confirms or the owner dismisses it; a refused key switches the agent off after 10 minutes, a good answer resets them, and no other failure counts as a refusal; the hub alerts on a refused key; Stop all reaches every connected agent that could still drive the tent and names those it could not reach; the tent's new agent starts nothing while the old one is connected and has not confirmed. Old agent with new hub and new agent with old hub stay as safe as today. No safety-layer limit is loosened. npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="b-043-t01"></a>B-043-T01 — Failing test first, then tell an agent that lost its tent to switch everything off and run nothing | — | 0 h | 3 h | Implemented; verification pending | hardware | [PR #211](https://github.com/voidbrain/Grover/pull/211) recorded |
| 🟡 Medium | **Total** | — | 0 h (0 of 1 steps recorded) | 3 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-043.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-043-T01: [PR #211](https://github.com/voidbrain/Grover/pull/211) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-045"></a>[🐞 B-045](#top)

**A database error while an agent reports stops the hub**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: B-045-T01 — Failing test first, then keep the hub up when a write fails in the agent message handler (Planned).

| | |
|---|---|
| **Issue** | The hub writes an agent's status and events to SQLite inside the broker's publish handler (AgentLink.handle), and nothing catches an error there: it becomes an unhandled rejection, which ends the hub process. A full or missing disk, or a locked database, then takes down Stop all, the alerts and the app together. The tents are not affected: agents run on without the hub. On main before B-043 too; found on 2026-12-22 while finding out why a test file of #211 failed without a failing test. |
| **Reproduce** | Real hub, one agent on mock drivers: rename the agents table and let the agent publish its status. The process gets an unhandled rejection 'no such table: agents' from Store.recordAgentStatus (reproduced 2026-12-22). |
| **Check** | A failing test committed first: with the database failing, a status, an event and an ack from an agent do not end the hub; Stop all still reaches a connected agent; the error is logged; an event that was not stored is not confirmed as stored; once the database answers again the hub stores the next status. npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-045-t01"></a>B-045-T01 — Failing test first, then keep the hub up when a write fails in the agent message handler | — | 0 h | 1 h | Planned | maintenance | [PR #211](https://github.com/voidbrain/Grover/pull/211) opened |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 1 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-045.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-045-T01: [PR #211](https://github.com/voidbrain/Grover/pull/211) opened. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-049"></a>[🐞 B-049](#top)

**Switching off an output while it is still switching on does nothing, and is answered ok**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Actuators.turnOff returns at once when the slot is not on yet, and while switchOn waits for its driver the slot is still off. A switch-off of one output that arrives in that moment writes nothing and is acknowledged ok; the output then comes on and stays on, a light until its window or dark period acts, a fan or loop until someone looks. Stop all and mode changes are not affected (they count an epoch). The moment is as long as the driver's write: milliseconds on I2C, longer when a write is slow. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan whose set(true) takes 200 ms: send switch on and, 50 ms later, switch off. Both are answered ok and the fan is on afterwards. |
| **Check** | A failing test committed first: the last command wins, so the output is off after a switch-off that arrives while it is switching on; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | 1 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0 h | 2 of 2 completed | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-049-t01"></a>B-049-T01 — Failing test first, then let a switch-off win over a switch-on still under way | 1 h | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #227](https://github.com/voidbrain/Grover/pull/227) opened by NERV from coding/b-049-t01-92367308; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded |
| — | <a id="b-049-t02"></a>B-049-T02 — Failing test first, then let a switch-off drop a pump run still waiting in the queue | — | 0 h | Completed | [PR #230](https://github.com/voidbrain/Grover/pull/230) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) opened by NERV from coding/b-049-t02-47793c13 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-049.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-049-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #227](https://github.com/voidbrain/Grover/pull/227) opened by NERV from coding/b-049-t01-92367308; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded · B-049-T02: [PR #230](https://github.com/voidbrain/Grover/pull/230) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) opened by NERV from coding/b-049-t02-47793c13. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-050"></a>[🐞 B-050](#top)

**One output that never answers stops every schedule and the watchdog, without a word**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Agent.runTick waits for each driver write without a time limit, and the ticker starts no new tick while one runs (apps/agent/src/agent.ts). A write that never returns stops all later ticks: windows no longer switch other outputs off, a stuck relay is no longer retried, the pump cap check is gone (each pump's own timer still works), and no fault or alert is raised. A stop waits for the same tick; main.ts leaves after 5 s with outputs still on (PR #195 switches the others off first). Probes have a time limit; outputs do not. Whether a write on the Pi can hang that long is not known: gpio runs pinctrl without a time limit, I2C relies on the kernel's. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers: a fan whose set(true) never returns, its window opening at 10:01, and a light whose window ends at 10:02. After 10:02 the light is still on, no fault is logged and no tick starts. |
| **Check** | Failing tests committed first: with one output that never answers, the schedules of the others and the watchdog go on, a fault and an alert name it, it is never reported as off, and a stop switches the others off; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-050-t01"></a>B-050-T01 — Failing tests first, then keep the tick going when one output does not answer | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) first part; [PR #229](https://github.com/voidbrain/Grover/pull/229) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-050.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-050-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) first part; [PR #229](https://github.com/voidbrain/Grover/pull/229) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-051"></a>[🐞 B-051](#top)

**A pump that fails to switch on is not reported**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Actuators.run catches a failed switch-on and only settles the queue; the caller of a command or a schedule never looks at done. A hand run is acknowledged ok (queued) and nothing else follows; a scheduled run, such as a pump on a timer, fails silently every time. Only a feed notices. The plants then go without water and no fault or alert says so. Found by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a pump whose set(true) throws: a run command answers ok, no fault is logged and no event leaves. The same path serves schedules. |
| **Check** | A failing test committed first: a run by hand or by schedule whose pump does not switch on is logged as a fault that names the pump; one dropped by Stop all is not; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-051-t01"></a>B-051-T01 — Failing test first, then log a fault when a pump does not switch on | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-051.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-051-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-052"></a>[🐞 B-052](#top)

**The agent can leave with outputs on when it is stopped or fails while starting**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | apps/agent/src/main.ts waits for agent.start() before it listens for SIGINT, SIGTERM and uncaught errors. start() applies the saved settings and runs the first tick, which can switch lights, fans and loops on. A stop from systemd or an error in that time ends the process without switching anything off, and a gpio level stays after the process is gone. After an error systemd starts it again after 3 s and opening the drivers writes off; after a stop nothing does. Code read by the audit of 2026-12-28 at df9d86be, not run. |
| **Reproduce** | Not run yet. In a test: start main.ts with a driver that is slow while the first tick runs, send SIGTERM, and look at the outputs' last level. |
| **Check** | A failing test committed first shows an output left on after a SIGTERM and after an error during start; then both end with everything off; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-052-t01"></a>B-052-T01 — Failing test first, then listen for a stop before the agent starts | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-052.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-052-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-015"></a>[✨ F-015](#top)

**Rig map: the tent as a live diagram, with its controls**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | The dashboard lists probes and actuators as cards; nothing shows how the rig is plumbed and wired (supply tanks → their pumps → mixing tank → feed pumps → pots with their loops; lights, fan, air temperature) or where a fault or a running pump sits in it. Requested by the owner on 2026-11-24 ("a visual map would be nice, maybe as an alternative page, with all controls and situation"). |
| **Reproduce** | `npm run dev`: there is no view of the rig as it is built. |
| **Check** | An alternative page per tent (a link from the dashboard) draws the rig from its setup, not a fixed picture: the six supply tanks with level and low marks, their pumps, the mixing tank, each pot's feed pump, loop, level, EC, pH and plant (name, phase, day), and the tent's lights, fan and air temperature. Live: pumps and switches show on, waiting or off, a feed in progress shows its step, stale readings and alerts are marked on the part they concern. Controls on each part are the dashboard's (Run, Switch, Feed now, Read now, Stop all), go through the same API, and disable while running (B-005). Works at phone width and in both themes (STYLE-GUIDE tokens). A client spec covers drawing from a setup and one control. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | 0.75 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0 h | 3 of 3 completed | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-015-t01"></a>F-015-T01 — Build the rig map | — | 0 h | Completed | [PR #26](https://github.com/voidbrain/Grover/pull/26) implementation |
| — | <a id="f-015-t02"></a>F-015-T02 — Agent tries the rig map at phone and laptop width, light and dark, on the dev stack | 0.5 h | 0 h | Completed | [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded; [PR #222](https://github.com/voidbrain/Grover/pull/222) agent check |
| — | <a id="f-015-t03"></a>F-015-T03 — Record the try of the rig map; fix what it found | 0.25 h | 0 h | Completed | [PR #222](https://github.com/voidbrain/Grover/pull/222) agent check |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-015.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-015-T01: [PR #26](https://github.com/voidbrain/Grover/pull/26) implementation · F-015-T02: [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded; [PR #222](https://github.com/voidbrain/Grover/pull/222) agent check · F-015-T03: [PR #222](https://github.com/voidbrain/Grover/pull/222) agent check. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-24 |
| Verification | Pending |
| Reviewed | 2026-11-24 |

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

### <a id="b-034"></a>[🐞 B-034](#top)

**The agent still runs commands and configs after stop() switched everything off**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟡 Medium | 1.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-034-T01 — Failing test first, then refuse commands and configs once stop() has begun and switch off again before exit (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Agent.doStop (apps/agent/src/agent.ts:145-166) clears the ticker, waits for ticks and calls allOff('safety'), then waits up to 2 s for feeds and publishes offline before endAsync; onMessage/execute (416-492) never check this.stopping and doStop never waits on this.applying, so a run or switch-on command, or a config whose catch-up tick switches a window on, arriving in that window turns an actuator on after the switch-off. GPIO drivers have no close (drivers/hardware.ts), so the level stays after exit and a pump run is no longer bounded by its timer. Found by the 2026-12-20 full audit (code read; no hardware run). |
| **Reproduce** | In apps/agent/test: start an agent on mock drivers in normal mode, call agent.stop() and, before it resolves, deliver a run command through execute(): the command is acked ok and the pump is on when stop() settles |
| **Check** | A failing test committed first: a command or config delivered after stop() began is refused or ignored, and every actuator is off when stop() settles; the fix keeps every safety-layer limit (AGENTS.md); npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="b-034-t01"></a>B-034-T01 — Failing test first, then refuse commands and configs once stop() has begun and switch off again before exit | — | 0 h | 1.5 h | Implemented; verification pending | hardware | [PR #194](https://github.com/voidbrain/Grover/pull/194) recorded by the 2026-12-20 full audit; [PR #195](https://github.com/voidbrain/Grover/pull/195) opened by NERV |
| 🟡 Medium | **Total** | — | 0 h (0 of 1 steps recorded) | 1.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-034.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-034-T01: [PR #194](https://github.com/voidbrain/Grover/pull/194) recorded by the 2026-12-20 full audit; [PR #195](https://github.com/voidbrain/Grover/pull/195) opened by NERV. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

### <a id="f-008"></a>[✨ F-008](#top)

**Alerts for NERV: out-of-range values, offline agent, faults**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟡 Medium | 3 h agent + 0.25 h owner | `nerv:F-122-T02`, `blocks:F-001-T06` | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-008-T03 — Owner sees a Grover alert delivered by NERV (waits on nerv:F-122-T02) (Planned).

| | |
|---|---|
| **Issue** | Nothing tells the owner when pH, EC, temperature or level leave the phase range, when an agent goes offline or a driver faults; NERV can only poll `grover_overview`. |
| **Reproduce** | Stop the agent or push a reading outside the range: nothing is raised. |
| **Check** | The hub raises and clears alerts with hysteresis, lists them in the client and through an MCP tool, and NERV can deliver them (its own pack, recorded in NERV's backlog). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-008-t07"></a>F-008-T07 — Notify the owner with Grover closed (Web Push) | — | 0 h | 3 h | Implemented; verification pending | `blocks:F-001-T06` | — | alerts | 🤖 | [PR #140](https://github.com/voidbrain/Grover/pull/140) record; [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #188](https://github.com/voidbrain/Grover/pull/188) recorded; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21; [PR #225](https://github.com/voidbrain/Grover/pull/225) implemented |
| 🟢 Small | <a id="f-008-t03"></a>F-008-T03 — Owner sees a Grover alert delivered by NERV (waits on nerv:F-122-T02) | 0 h | 0 h | 0 h agent + 0.25 h owner | Planned | `nerv:F-122-T02` | — | alerts | ⏳ 🧑‍🔧 | — |
| 🟡 Medium | **Total** | 6.5 h (6 of 9 steps) | 0 h (0 of 9 steps recorded) | 3 h agent + 0.25 h owner | 7 of 9 completed | | | | | |

<details><summary>Done steps (7)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-008-t01"></a>F-008-T01 — Build Grover-side alerts (thresholds, feeds, offline agents) | — | 0 h | Completed | [PR #17](https://github.com/voidbrain/Grover/pull/17) implementation |
| — | <a id="f-008-t02"></a>F-008-T02 — Hysteresis at alert thresholds | 1.5 h | 0 h | Completed | [PR #35](https://github.com/voidbrain/Grover/pull/35) feature |
| — | <a id="f-008-t04"></a>F-008-T04 — Write the alert contract for NERV | 1.5 h | 0 h | Completed | [PR #53](https://github.com/voidbrain/Grover/pull/53) feature |
| — | <a id="f-008-t05"></a>F-008-T05 — Tell the owner when NERV stops reading alerts | 3 h | 0 h | Completed | [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature |
| — | <a id="f-008-t06"></a>F-008-T06 — Probe alerts carry context.probeKind | 0.5 h | 0 h | Completed | [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature |
| — | <a id="f-008-t08"></a>F-008-T08 — Evaluate sharing NERV's Web Push code with Grover (blocks criterion) before the port | — | 0 h | Completed | [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #155](https://github.com/voidbrain/Grover/pull/155) implemented: decision note |
| — | <a id="f-008-t09"></a>F-008-T09 — Owner chooses: Web Push as the first 🧊 Blocks package (A) or a copy in Grover (B) | 0 h | 0 h | Completed | [PR #155](https://github.com/voidbrain/Grover/pull/155) record; [PR #169](https://github.com/voidbrain/Grover/pull/169) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #17](https://github.com/voidbrain/Grover/pull/17) implementation · F-008-T02: [PR #35](https://github.com/voidbrain/Grover/pull/35) feature · F-008-T04: [PR #53](https://github.com/voidbrain/Grover/pull/53) feature · F-008-T05: [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature · F-008-T06: [PR #126](https://github.com/voidbrain/Grover/pull/126) record; [PR #140](https://github.com/voidbrain/Grover/pull/140) feature · F-008-T07: [PR #140](https://github.com/voidbrain/Grover/pull/140) record; [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #188](https://github.com/voidbrain/Grover/pull/188) recorded; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21; [PR #225](https://github.com/voidbrain/Grover/pull/225) implemented · F-008-T08: [PR #154](https://github.com/voidbrain/Grover/pull/154) record; [PR #155](https://github.com/voidbrain/Grover/pull/155) implemented: decision note · F-008-T09: [PR #155](https://github.com/voidbrain/Grover/pull/155) record; [PR #169](https://github.com/voidbrain/Grover/pull/169) closed. — |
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
| 🔴 Open | 🔶 P2 | 🟡 Medium | 2.5 h agent + 0.75 h owner | — | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-026-T04 — Encrypted off-host copy of the backup into iCloud Drive (NERV-backups/grover), pulled by the Mac (Implemented; verification pending).

| | |
|---|---|
| **Issue** | F-010 gave the hub a `backup` command (`apps/hub/src/backup.ts`) but nothing runs it: no schedule, the copy lives on the same SD card as the database, and no restore has ever been tried outside a unit test. A dead SD card loses the grow history. NERV has a tested restore drill (`test/restore-drill.test.ts`); Grover has none. The coordinator's durable-data table (F-021) reads this record. Evidence: [NERV practices transfer report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md), class C item C4; missing practices M8 and M10 (soak not proposed); situation-gap row X3. Owner decision 2026-11-26 in chat: "NERV practices inventory accept all" (all 22 proposals of the [report](https://github.com/voidbrain/coordinator/blob/main/docs/reviews/2026-11-26-nerv-practices-transfer.md); this record is proposal 20). |
| **Reproduce** | `npm run hub -- backup <file>` works on demand; search the repository for a timer, cron or scheduled job that calls it: none. No file documents where a copy goes or how to restore. |
| **Check** | A scheduled backup with retention runs on the Pi (F-026-T01); a test restores the newest copy into a running hub and reads its rooms and readings (F-026-T02); the owner chooses where the off-host copy goes (F-026-T03) and the copy happens (F-026-T04, set up on the Mac by the owner in F-026-T06); the owner restores once on the Pi from the off-host copy and the date is recorded (F-026-T05). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-026-t04"></a>F-026-T04 — Encrypted off-host copy of the backup into iCloud Drive (NERV-backups/grover), pulled by the Mac | 2.5 h | 0 h | 2.5 h | Implemented; verification pending | — | [F-026-T05](#f-026-t05), [F-026-T06](#f-026-t06) | maintenance | 🤖 | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented; [PR #187](https://github.com/voidbrain/Grover/pull/187) closing sweep 2026-12-16; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21 |
| 🟢 Small | <a id="f-026-t06"></a>F-026-T06 — Owner: turn on iCloud Drive on the Mac, keep the backup key, load the pull job | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-026-T04](#f-026-t04) | [F-026-T05](#f-026-t05) | maintenance | ⏳ 🧑‍🔧 | [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded |
| 🟢 Small | <a id="f-026-t05"></a>F-026-T05 — Owner: restore once on the Pi from the off-host copy | 0 h | 0 h | 0 h agent + 0.5 h owner | Planned | [F-026-T04](#f-026-t04), [F-026-T06](#f-026-t06) | — | maintenance | ⏳ 🧑‍🔧 | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan |
| 🟡 Medium | **Total** | 6 h (5 of 6 steps) | 0 h (0 of 6 steps recorded) | 2.5 h agent + 0.75 h owner | 3 of 6 completed | | | | | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-026-t01"></a>F-026-T01 — Scheduled backup with retention | 2 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #141](https://github.com/voidbrain/Grover/pull/141) implemented; awaiting CI |
| — | <a id="f-026-t02"></a>F-026-T02 — Restore drill as an automated test | 1.5 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #157](https://github.com/voidbrain/Grover/pull/157) implemented; awaiting CI |
| — | <a id="f-026-t03"></a>F-026-T03 — Owner: choose where the off-host copy goes | 0 h | 0 h | Completed | [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-026.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-026-T01: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #141](https://github.com/voidbrain/Grover/pull/141) implemented; awaiting CI · F-026-T02: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #157](https://github.com/voidbrain/Grover/pull/157) implemented; awaiting CI · F-026-T03: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded · F-026-T04: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan; [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded; [PR #176](https://github.com/voidbrain/Grover/pull/176) implemented; [PR #187](https://github.com/voidbrain/Grover/pull/187) closing sweep 2026-12-16; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21 · F-026-T05: [PR #52](https://github.com/voidbrain/Grover/pull/52) plan · F-026-T06: [PR #161](https://github.com/voidbrain/Grover/pull/161) owner answer 2026-12-14 recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="f-117"></a>[✨ F-117](#top)

**Smart plugs: the nursery and the tent watched, then switched, until the tent Pi takes over**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟣 Very large | 14 h | [F-005-T04](#f-005-t04) | — | 🤖 | — | — |

💻 **→** Next: F-117-T01 — Watch only: both plugs are shown, and the owner hears when one is off that should be on (Planned).

| | |
|---|---|
| **Issue** | Owner 2026-12-24 in chat: "totam planter (Totam device) is connected to Tapo Totam plug. it is the kindergarden of grover plants. the other smart plug (alexa kknows it as giardino) is connected to the tent greenhouse and handles lights and fans while grover wip"; "its a smart plug with 2 out", "Smart Life or Tuya app i think"; then "add the three plug steps to Grover's backlog". Until the tent Pi is wired (F-005-T04) two smart plugs keep the plants alive, and Grover sees neither: a plug that is off or gone is noticed only by looking at the plants. |
| **Reproduce** | Grover's rooms know probes, pumps and switches of an agent; a plug on the home network has no place, and the nursery is not connected to anything (docs/DESIGN.md, Plant cycle). |
| **Check** | Each step's own acceptance, in this order: watch, switch, hand over to the Pi. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🔴 Large | <a id="f-117-t01"></a>F-117-T01 — Watch only: both plugs are shown, and the owner hears when one is off that should be on | — | 0 h | 6 h | Planned | — | [F-117-T02](#f-117-t02) | alerts | [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded |
| 🔴 Large | <a id="f-117-t02"></a>F-117-T02 — Grover switches the tent's two outlets on its own schedule, once Alexa's routine is off | — | 0 h | 6 h | Planned | [F-117-T01](#f-117-t01) | [F-117-T03](#f-117-t03) | hardware | [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded |
| 🟡 Medium | <a id="f-117-t03"></a>F-117-T03 — The tent Pi takes over; the plug stays as the main switch | — | 0 h | 2 h | Planned | [F-117-T02](#f-117-t02), [F-005-T04](#f-005-t04) | — | hardware | [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded |
| 🟣 Very large | **Total** | — | 0 h (0 of 3 steps recorded) | 14 h | 0 of 3 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-117.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-117-T01: [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded · F-117-T02: [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded · F-117-T03: [PR #224](https://github.com/voidbrain/Grover/pull/224) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-24 |
| Verification | Pending |
| Reviewed | 2026-12-24 |

</details>

---

### <a id="f-018"></a>[✨ F-018](#top)

**Pumps through an L298N driver (two pins on the MCP23017)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟣 Blocked | ◻️ P2 | 🟢 Small | 0.25 h agent + 1.5 h owner | [F-005-T04](#f-005-t04) | — | ⏳ | 🧑‍🔧 | — |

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
| Reviewed | 2026-12-23 |

</details>

---

### <a id="f-029"></a>[✨ F-029](#top)

**Use the 🧱 bricks charts: probe readings, feeds and doses, plant report**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 1.5 h | — | [B-031-T03](#b-031-t03), [F-031-T02](#f-031-t02), [F-032-T02](#f-032-t02) | 🤖 | — | — |

💻 **→** Next: F-029-T03 — Update the Calvary hub to the merged main (Planned).

| | |
|---|---|
| **Issue** | Owner request 2026-11-26 (late evening): bricks plans shared chart components (line, bar, stacked bar, donut) in 🧱 bricks:F-014; Grover is a consumer and owns its adoption here. Grover draws its plant chart by hand (`apps/client/src/app/plant/plant-chart.ts`, SVG) and is on `@voidbrain/bricks` 0.1.0. Waits on the bricks release with the charts (bricks:F-014-T07). |
| **Reproduce** | `apps/client/src/app/plant/plant-chart.ts` draws readings, target bands and markers in its own SVG; feeds and doses show as lists only. |
| **Check** | Grover is on the bricks release with the charts; the plant page's readings chart is a bricks line chart with the same bands and markers and plant-chart.ts is removed with its tests (F-029-T01); feeds and doses per day show as a bricks bar or stacked bar chart (F-029-T02); e2e and axe pass in light and dark (axe arrives with F-023); Calvary is updated (F-029-T03) and the owner has looked at the page there (F-029-T04). |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-029-t03"></a>F-029-T03 — Update the Calvary hub to the merged main | 0.25 h | 0 h | 0.25 h | Planned | — | [B-031-T03](#b-031-t03), [F-029-T04](#f-029-t04), [F-031-T02](#f-031-t02), [F-032-T02](#f-032-t02) | bricks-adoption | — |
| 🟢 Small | <a id="f-029-t05"></a>F-029-T05 — Drop the local-time shift: bx-line-chart timeZone local | — | 0 h | 1 h | Implemented; verification pending | — | — | bricks-adoption | [PR #142](https://github.com/voidbrain/Grover/pull/142) recorded; [PR #151](https://github.com/voidbrain/Grover/pull/151); [PR #165](https://github.com/voidbrain/Grover/pull/165) localStamp kept, owner decides; [PR #163](https://github.com/voidbrain/Grover/pull/163) closing sweep 2026-12-14; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21 |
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
| PR / evidence | Steps: F-029-T01: [PR #71](https://github.com/voidbrain/Grover/pull/71) plan · F-029-T02: [PR #71](https://github.com/voidbrain/Grover/pull/71) plan · F-029-T04: [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work · F-029-T05: [PR #142](https://github.com/voidbrain/Grover/pull/142) recorded; [PR #151](https://github.com/voidbrain/Grover/pull/151); [PR #165](https://github.com/voidbrain/Grover/pull/165) localStamp kept, owner decides; [PR #163](https://github.com/voidbrain/Grover/pull/163) closing sweep 2026-12-14; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21. — |
| Components | — |
| Decisions | — |
| Opened | 2026-11-26 |
| Verification | Pending |
| Reviewed | 2026-11-27 |

</details>

---

### <a id="b-031"></a>[🐞 B-031](#top)

**The hub's /mcp endpoint has no caller authentication of its own**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | [F-029-T03](#f-029-t03) | — | — | ⏳ 🧑‍🔧 | — |

💻 **→** Next: B-031-T03 — Owner: make the tokens on the hub and pair each device once (Planned).

| | |
|---|---|
| **Issue** | Found while writing the threat map (F-024-T02): `/mcp` and the HTTP API accept any caller that passes the host and origin allowlist (`hostAllowed` in `apps/hub/src/http.ts`). The only other barrier is that the hub is reached through Tailscale. Every MCP tool, including `grover_run_pump`, `grover_switch`, `grover_feed_pot` and `grover_set_mode`, is open to whoever reaches the hub, with no token, no per-tool scope and no read-only mode for a model client. The agent-side limits still hold (pump cap, one pump at a time), so the effect is bounded, but a caller is not identified. |
| **Reproduce** | Read `apps/hub/src/http.ts` (`/mcp` route) and `apps/hub/src/mcp.ts`: no credential is checked. |
| **Check** | A decision, recorded here: either the hub accepts a token for `/mcp` and the API (and a read-only scope for a model client), or the owner accepts Tailscale as the only barrier and says so. A failing test first for whichever is chosen. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="b-031-t03"></a>B-031-T03 — Owner: make the tokens on the hub and pair each device once | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-029-T03](#f-029-t03) | — | app | ⏳ 🧑‍🔧 | [PR #164](https://github.com/voidbrain/Grover/pull/164) owner step; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 3 steps recorded) | 0.25 h owner | 2 of 3 completed | | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-031-t01"></a>B-031-T01 — Owner decides caller authentication for /mcp and the API | — | 0 h | Completed | [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) owner answer 2026-12-14 recorded |
| — | <a id="b-031-t02"></a>B-031-T02 — Require a token for /mcp and the API, read-only scope for a model client | — | 0 h | Completed | [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) token, read-only scope, dashboard pairing, tests |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-031.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-031-T01: [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) owner answer 2026-12-14 recorded · B-031-T02: [PR #156](https://github.com/voidbrain/Grover/pull/156) record; [PR #164](https://github.com/voidbrain/Grover/pull/164) token, read-only scope, dashboard pairing, tests · B-031-T03: [PR #164](https://github.com/voidbrain/Grover/pull/164) owner step; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="b-040"></a>[🐞 B-040](#top)

**The dashboard cannot set a timed switch, though the owner chose dashboard and NERV**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: B-040-T01 — Failing spec first, then the room card offers a timed switch (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner answer 4 of F-028-T05 (2026-12-05, "both"): a timed switch is possible from the dashboard and by asking NERV. F-028-T03 (#111, closed 2026-12-16) built the MCP argument, the REST field and, in the client, only the badge with the time left and its Cancel button: the room card and the rig map switch an actuator on or off with no duration (`hub.switch(a.id, …)` without `durationMinutes`, apps/client/src/app/room/room-card.html and map/rig-map.ts), although `HubService.switch` takes one. Found 2026-12-21 while documenting the timed switch for B-038-T01. |
| **Reproduce** | In the client, open a room card: a switch has no way to choose a duration; grep `durationMinutes` in apps/client/src/app: only hub.ts and the spec name it. |
| **Check** | A failing client spec committed first: the room card offers a timed switch (a duration, bounded 1 to 1440 minutes, for a light, fan or other switch, never a pump) that calls hub.switch with durationMinutes; DESIGN's Timed switch section says so; test:client, npm test and CI pass; the owner's look on a phone stays an owner check |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-040-t01"></a>B-040-T01 — Failing spec first, then the room card offers a timed switch | — | 0 h | 0.25 h | Implemented; verification pending | app | [PR #206](https://github.com/voidbrain/Grover/pull/206) opened; [PR #231](https://github.com/voidbrain/Grover/pull/231) implemented |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-040.md) · [Notes](work/notes/B-040/)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-040-T01: [PR #206](https://github.com/voidbrain/Grover/pull/206) opened; [PR #231](https://github.com/voidbrain/Grover/pull/231) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-21 |
| Verification | Pending |
| Reviewed | 2026-12-21 |

</details>

---

### <a id="b-041"></a>[🐞 B-041](#top)

**The e2e test "MCP: a run started over MCP is logged with source mcp" timed out once in CI**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | CI run 50856572107 (PR #205, first attempt, 2026-12-21) failed in the backend tests: apps/hub/test/e2e.test.ts, "MCP: a run started over MCP is logged with source mcp (threat map MCP08)", "timed out waiting for off actuation of the MCP run" after 5 s; the rerun passed. Ordinary commands went to QoS 0 the same day (B-039, #197); whether that is linked is not known. A local full hub run the same day had reconnect.test.ts (B-039) time out once under load too; it passed alone and on the rerun. |
| **Reproduce** | Run apps/hub/test/e2e.test.ts repeatedly under load (for example with the rest of the backend suite in parallel) and count the timeouts of that test. |
| **Check** | The test's flake is reproduced or bounded (repeated runs under load, output kept), the cause named, then a failing test or a deterministic wait fixes it; the fix keeps every safety-layer limit and B-039's QoS rule (Stop all QoS 1, ordinary commands QoS 0); npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-041-t01"></a>B-041-T01 — Reproduce the MCP-run e2e timeout, keep its output, make the test deterministic | — | 0 h | Completed | [PR #206](https://github.com/voidbrain/Grover/pull/206) opened; [PR #228](https://github.com/voidbrain/Grover/pull/228) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-041.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-041-T01: [PR #206](https://github.com/voidbrain/Grover/pull/206) opened; [PR #228](https://github.com/voidbrain/Grover/pull/228) implemented; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-21 |
| Verification | Pending |
| Reviewed | 2026-12-21 |

</details>

---

### <a id="b-044"></a>[🐞 B-044](#top)

**Dropped events of an agent can flood the fault list**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: B-044-T01 — Failing test first, then bound the faults logged for dropped events (Planned).

| | |
|---|---|
| **Issue** | Each reading, actuation or feed event the hub drops because its id is not, or no longer, in a room of the agent becomes a fault of its own (AgentLink.handle; faults are unique by agent, time and subject). An agent that lost its tent keeps reading its probes (B-043), so every reading adds a fault, and a misbehaving agent can add as many as it likes. GET /api/faults returns the newest 200, so real faults drop out of view, and faults are kept for good. Found by the review of #210 and reproduced by its second review. |
| **Reproduce** | Register an agent, take its tent away and publish 300 readings of its old probe with different times on its events topic: 300 faults, 200 listed, and an earlier real fault is no longer in GET /api/faults (reproduced 2026-12-22 in the second review of #210) |
| **Check** | A failing test committed first: repeated dropped events of one agent about one subject add a bounded number of faults, the first one is still logged with its reason, and an earlier real fault stays in GET /api/faults; the agent's own reported faults are not limited; B-036's and B-042's tests pass unchanged; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-044-t01"></a>B-044-T01 — Failing test first, then bound the faults logged for dropped events | — | 0 h | 1 h | Planned | maintenance | [PR #210](https://github.com/voidbrain/Grover/pull/210) opened |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 1 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-044.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-044-T01: [PR #210](https://github.com/voidbrain/Grover/pull/210) opened. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="b-046"></a>[🐞 B-046](#top)

**The tests leave their temporary folders on the Mac**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-046-T01 — The test run removes the temporary folders it makes (Planned).

| | |
|---|---|
| **Issue** | `apps/agent/test/agent.test.ts` (lines 32 and 486) and `apps/agent/test/agent-runs-and-faults.test.ts` (line 45) make folders and leave some behind. On 2026-12-23 the owner's Mac held 922 `grover-agent-` folders, all older than two days; every scan of its temporary folder is slow. |
| **Reproduce** | Count the folders named above in the temporary folder, run the test file, count again. |
| **Check** | After the test run the temporary folder holds no new folder of ours, also when a test fails. NERV's way, one temporary folder for each test file's process (nerv:B-596), covers every file at once. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-046-t01"></a>B-046-T01 — The test run removes the temporary folders it makes | — | 0 h | 0.5 h | Planned | maintenance | [PR #223](https://github.com/voidbrain/Grover/pull/223) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-046.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-046-T01: [PR #223](https://github.com/voidbrain/Grover/pull/223) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### <a id="b-053"></a>[🐞 B-053](#top)

**The end of a timed run switches off a fan that was switched on by hand meanwhile**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | A schedule that runs a switch for a time (at, every) sets a plain timer for its end (Agent.runTick, apps/agent/src/agent.ts). Nothing cancels it: after Stop all or a hand switch the old timer still switches the output off. It errs to off, but a fan switched on by hand goes off by itself. Noted in the audit of 2026-12-20 (finding 13) as untracked; reproduced by the audit of 2026-12-28 on mock drivers at df9d86be. |
| **Reproduce** | Mock drivers, a fan with an every-minute run of 600 ms: Stop all during the run, then switch the fan on by hand: it goes off when the old run would have ended. |
| **Check** | A failing test committed first: a hand switch after a stopped timed run holds; a timed run that is not interrupted still ends on time; no safety-layer limit is loosened; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="b-053-t01"></a>B-053-T01 — Failing test first, then drop a timed run's end when something else took over | — | 0 h | Completed | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-053.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-053-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded; [PR #228](https://github.com/voidbrain/Grover/pull/228) recorded; [PR #232](https://github.com/voidbrain/Grover/pull/232) closed. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-054"></a>[🐞 B-054](#top)

**The alert for an output that may still be on is never cleared once its output and agent are both deleted**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | 🤖 | — | — |

💻 **→** Next: B-054-T01 — Failing test first, then let the alert end once its output and agent are both gone (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The alert stuck:<actuatorId> is cleared when a status of an agent that has or had the output no longer lists it (onStuck in apps/hub/src/alerts.ts, B-047). When the output and its agent are both deleted from the setup, no such status can come any more and nobody can dismiss the alert, so it stays in the app and in what NERV reads. Found by reading in the review of #228 on 2026-12-28, not reproduced. |
| **Reproduce** | Mock drivers: let an output fail to switch off until its alert is shown, delete the output, then delete its agent. The alert is still listed and no later event removes it. |
| **Check** | A failing test committed first: after the output and its agent are both deleted the alert can be ended, and never silently while the output may still be on: the owner is told what to check in the tent, as with the warning about an agent that will not come back; while either of the two exists nothing changes; npm test and CI pass |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-054-t01"></a>B-054-T01 — Failing test first, then let the alert end once its output and agent are both gone | — | 0 h | 0 h | Implemented; verification pending | hardware | [PR #229](https://github.com/voidbrain/Grover/pull/229) recorded; [PR #234](https://github.com/voidbrain/Grover/pull/234) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-054.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-054-T01: [PR #229](https://github.com/voidbrain/Grover/pull/229) recorded; [PR #234](https://github.com/voidbrain/Grover/pull/234) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="b-055"></a>[🐞 B-055](#top)

**The light amber is under AA contrast on the page background**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.25 h | — | — | 🤖 | — | — |

💻 **→** Next: B-055-T01 — Failing test first, then the amber of Bricks' grover theme (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The light `--bx-warn` (`#a86400` in apps/client/src/grover-theme.css) has 4.31:1 on `--bx-surface` and 4.46:1 on `--bx-surface-sunken`; docs/STYLE-GUIDE.md asks 4.5:1 for text (WCAG AA). Bricks draws text in this colour (outline badge). Grover's axe scan misses it because no scanned page shows such text there. Found by the review of bricks:F-008-T04 (bricks#758) on 2026-12-28. |
| **Reproduce** | Work out the contrast of the two colours, or run the contrast test of apps/client/src/theme.spec.ts with the old value. |
| **Check** | The light amber is the shade of Bricks' grover theme, `#a36100`, in the theme and the style guide; a client spec, committed failing first, holds every text colour of the theme at 4.5:1 or more on every surface, light and dark |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-055-t01"></a>B-055-T01 — Failing test first, then the amber of Bricks' grover theme | — | 0 h | 0.25 h | Implemented; verification pending | bricks-adoption | [PR #236](https://github.com/voidbrain/Grover/pull/236) implemented |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-055.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-055-T01: [PR #236](https://github.com/voidbrain/Grover/pull/236) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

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
| 🟢 Small | <a id="f-030-t02"></a>F-030-T02 — Agent looks at the probe page chart on Calvary, light and dark | 0.5 h | 0 h | 0.5 h | Implemented; verification pending | bricks-adoption | [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work; [PR #110](https://github.com/voidbrain/Grover/pull/110) implemented; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21 |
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
| PR / evidence | Steps: F-030-T01: [PR #79](https://github.com/voidbrain/Grover/pull/79) implemented and verified · F-030-T02: [PR #83](https://github.com/voidbrain/Grover/pull/83) owner check became agent work; [PR #110](https://github.com/voidbrain/Grover/pull/110) implemented; [PR #199](https://github.com/voidbrain/Grover/pull/199) closing sweep 2026-12-21. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-01 |
| Verification | Pending |
| Reviewed | 2026-12-01 |

</details>

---

### <a id="f-031"></a>[✨ F-031](#top)

**Ended plant state: history without a harvest**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h | [F-029-T03](#f-029-t03) | — | ⏳ | — | — |

💻 **→** Next: F-031-T02 — Agent looks at the ended plant state on Calvary (Planned).

| | |
|---|---|
| **Issue** | Owner request 2026-11-28 ("b later"): nine legacy plants were closed with last-recorded-date harvests as a stopgap because Grover only knew `harvestedOn`. A plant that died, was culled, or ended historically without a harvest needs an explicit ended state (`endedOn`) that frees its pot, keeps its history, and never pretends it was harvested. |
| **Reproduce** | A plant can only leave a pot and move to history by setting `harvestedOn`; there is no way to end a plant without recording a harvest. |
| **Check** | `Plant` supports `endedOn` (mutually exclusive with `harvestedOn`, cannot precede `startedOn` or `placedOn`); SQLite migration 10 adds `plants.ended_on`; `POST /api/plants/:id/end` frees the pot, keeps pot/report history, blocks further cycle actions, and removes the plant from MCP `growingOnly` / active pot overview; `PlantReports` stops at `endedOn`, emits an `ended` marker, and drops live pot alerts; the UI offers **End** on growing plants, shows **Ended (no harvest)** in the editor and plant page, and lists ended plants alongside harvested ones under **Past plants**; live hub data is untouched; tests across contracts, hub, HTTP+MCP e2e, and client pass. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-031-t02"></a>F-031-T02 — Agent looks at the ended plant state on Calvary | — | 0 h | 0.25 h | Planned | [F-029-T03](#f-029-t03) | — | app | [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded |
| 🟢 Small | **Total** | 2 h (1 of 2 steps) | 0 h (0 of 2 steps recorded) | 0.25 h | 1 of 2 completed | | | | |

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
| PR / evidence | Steps: F-031-T01: [PR #80](https://github.com/voidbrain/Grover/pull/80) implemented and verified · F-031-T02: [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-02 |
| Verification | Pending |
| Reviewed | 2026-12-02 |

</details>

---

### <a id="f-032"></a>[✨ F-032](#top)

**Timed switch holds across a schedule edge**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h owner | [F-029-T03](#f-029-t03), [F-005-T04](#f-005-t04) | — | — | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-032-T02 — Owner updates the tent Pi agent to protocol 7 (Planned).

| | |
|---|---|
| **Issue** | Found 2026-12-06 building F-028-T02: owner answer 2 on the timed switch (docs/DESIGN.md, "Timed switch") is "timer holds": a schedule start or end inside the timed period must not cancel it. The hub owns the timer, but the agent acts on its window edges and knows nothing of it, so a window that starts or ends during the timed period still switches the actuator at its edge. |
| **Reproduce** | Fan with a window from 06:00; at 05:00 switch it off for 2 hours (F-028-T02, `Commands.switch` with `durationMinutes`): at 06:00 the agent's window edge switches it on. |
| **Check** | During an open timer the actuator stays in the timed state across a window edge, on the agent too while the hub is down; the revert still follows the schedule at its time; a test with a window edge inside the timed period; `PROTOCOL_VERSION` bumped if the agent learns of timers. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-032-t02"></a>F-032-T02 — Owner updates the tent Pi agent to protocol 7 | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-029-T03](#f-029-t03), [F-005-T04](#f-005-t04) | — | app | ⏳ 🧑‍🔧 | [PR #159](https://github.com/voidbrain/Grover/pull/159) recorded; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded |
| 🟢 Small | **Total** | 2.5 h (2 of 3 steps) | 0 h (0 of 3 steps recorded) | 0.25 h owner | 2 of 3 completed | | | | | |

<details><summary>Done steps (2)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-032-t01"></a>F-032-T01 — Hold the timed state across a schedule edge, test first | 1.5 h | 0 h | Completed | [PR #108](https://github.com/voidbrain/Grover/pull/108) recorded; [PR #159](https://github.com/voidbrain/Grover/pull/159) timer in the config, protocol 7 |
| — | <a id="f-032-t03"></a>F-032-T03 — A direct command overrides dark; a timer never does | 1 h | 0 h | Completed | [PR #166](https://github.com/voidbrain/Grover/pull/166) implemented |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-032.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-032-T01: [PR #108](https://github.com/voidbrain/Grover/pull/108) recorded; [PR #159](https://github.com/voidbrain/Grover/pull/159) timer in the config, protocol 7 · F-032-T02: [PR #159](https://github.com/voidbrain/Grover/pull/159) recorded; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded · F-032-T03: [PR #166](https://github.com/voidbrain/Grover/pull/166) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-06 |
| Verification | Pending |
| Reviewed | 2026-12-06 |

</details>

---

### <a id="f-100"></a>[✨ F-100](#top)

**Rotation date for the agent MQTT tokens**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 0.25 h agent + 0.5 h owner | [F-005-T04](#f-005-t04) | — | ⏳ | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-100-T01 — Owner reads the issue dates and rotates the agent tokens (Planned).

| | |
|---|---|
| **Issue** | Each agent authenticates to the hub's MQTT broker with a token the hub issues (POST /api/agents/<id>/token, only its hash stored); no file records when the tokens were issued or last rotated, and nothing reminds anyone to rotate them (coordinator CREDENTIALS: last rotation unknown; 2026-12-13 gap review proposal 16, repeats G4, accepted by the owner in chat, "accept all") |
| **Reproduce** | git grep -n -i rotat -- docs README.md finds no rotation date; the hub's agents.created_at keeps only the first issue, because issuing again updates token_hash only (apps/hub/src/store.ts:678) |
| **Check** | Each agent token's last rotation date is recorded in this record, and the next rotation is an owner step with notBefore 90 days after it, so check:freshness names it when it is due |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-100-t01"></a>F-100-T01 — Owner reads the issue dates and rotates the agent tokens | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-005-T04](#f-005-t04) | [F-100-T02](#f-100-t02) | maintenance | ⏳ 🧑‍🔧 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded |
| 🟢 Small | <a id="f-100-t02"></a>F-100-T02 — Record the rotation date and move the next reminder | — | 0 h | 0.25 h | Planned | [F-100-T01](#f-100-t01) | [F-100-T03](#f-100-t03) | maintenance | ⏳ 🤖 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 |
| 🟢 Small | <a id="f-100-t03"></a>F-100-T03 — Owner rotates the agent tokens again (90-day reminder) | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-100-T02](#f-100-t02), not before 2027-03-13 | — | maintenance | ⏳ 🧑‍🔧 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 |
| 🟢 Small | **Total** | — | 0 h (0 of 3 steps recorded) | 0.25 h agent + 0.5 h owner | 0 of 3 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-100.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-100-T01: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #220](https://github.com/voidbrain/Grover/pull/220) recorded · F-100-T02: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16 · F-100-T03: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### <a id="f-115"></a>[✨ F-115](#top)

**A push to main skips the CI jobs its train or PR just passed on the same tree**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | main repeats the whole CI on a tree the PR or train passed minutes before. Measured 2026-12-22 on the last 20 completed main runs of ci.yml: all 20 had the same tree, with every job passed (74 runner min, 60 jobs). The shared rule is project-harness:F-165; Bricks has a working version (bricks:B-084-T07, voidbrain/bricks#608). |
| **Reproduce** | Compare the tree of a merge commit on main with the tree of its second parent, then the jobs of the two CI runs. |
| **Check** | A push to main skips the heavy jobs only when its tree is exactly the tree its pull request or train passed with every job main would run, read from that run's own jobs; no answer, a partial run or another tree runs everything. A push after a partial or records-only run runs everything. The required check stays required. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-115-t01"></a>F-115-T01 — ci.yml skips a main run whose exact tree already passed in full (failing test first) | — | 0 h | Completed | [PR #214](https://github.com/voidbrain/Grover/pull/214) recorded; [PR #215](https://github.com/voidbrain/Grover/pull/215) recorded; [PR #221](https://github.com/voidbrain/Grover/pull/221) derived closing 2026-12-23 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-115.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-115-T01: [PR #214](https://github.com/voidbrain/Grover/pull/214) recorded; [PR #215](https://github.com/voidbrain/Grover/pull/215) recorded; [PR #221](https://github.com/voidbrain/Grover/pull/221) derived closing 2026-12-23. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### <a id="f-118"></a>[✨ F-118](#top)

**Reconcile Harness 14.16.0 and write the architecture review**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 3 h | — | — | 🤖 | — | — |

💻 **→** Next: F-118-T01 — Reconcile Harness 14.14.0 to 14.16.0 (Planned).

| | |
|---|---|
| **Issue** | check:freshness on 2026-12-28: the project is on Harness 14.14.0, the template on 14.16.0; the last architecture review is of 2026-11-26, 32 days old where the limit is 30. |
| **Reproduce** | npm run check:freshness |
| **Check** | check:freshness names neither; the reconcile follows docs/agents/maintenance.md and the review docs/agents/architecture-review.md; CI passes |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-118-t01"></a>F-118-T01 — Reconcile Harness 14.14.0 to 14.16.0 | — | 0 h | 2 h | Planned | maintenance | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded |
| 🟢 Small | <a id="f-118-t02"></a>F-118-T02 — Write the architecture review that is due | — | 0 h | 1 h | Planned | maintenance | [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded |
| 🟡 Medium | **Total** | — | 0 h (0 of 2 steps recorded) | 3 h | 0 of 2 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-118.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-118-T01: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded · F-118-T02: [PR #226](https://github.com/voidbrain/Grover/pull/226) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Adopt 🧱 bricks in the client**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟣 Very large | 14.25 h agent + 0.5 h owner | `bricks:F-003-T02`, `bricks:F-003-T04`, `bricks:F-003-T06`, `bricks:F-003-T05` | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-020-T03 — Primitives, part 1: buttons (Planned).

| | |
|---|---|
| **Issue** | `apps/client` (Angular 22) styles and builds every control itself: its own tokens in `src/styles.scss`, global buttons, fields, switch and segmented control, and per-page cards and tiles. The solution's shared Angular UI library 🧱 bricks (`voidbrain/bricks`, package `@voidbrain/bricks`: tokens primitive → semantic → component, themes base, plain and eva, foundations, components, patterns, genUI surfaces, a live-view helper) is being built (coordinator [coordinator:F-012](https://github.com/voidbrain/coordinator/blob/main/docs/BACKLOG.md#f-012)). Owner request 2026-11-25. Rules: Grover restyles by theme, never by overriding a bricks component; a component joins bricks only once a project needs it; one-offs stay here. |
| **Reproduce** | `apps/client/src/styles.scss` defines `--bg`, `--surface`, `--accent`, `--ok`/`--warn`/`--bad`, radii, spacing and font locally; `package.json` has no `@voidbrain/bricks`. |
| **Check** | The client pins one `@voidbrain/bricks` release and takes its tokens with a Grover theme (light and dark, the current green palette); every piece mapped below uses its bricks token, component or pattern, with no local override of a bricks component; Grover-only pieces stay and are listed in `docs/STYLE-GUIDE.md`; each generic piece bricks lacked is a merged bricks PR that the client then uses; client specs, build and CI pass; the owner's look on phone and desktop. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-020-t03"></a>F-020-T03 — Primitives, part 1: buttons | 1.25 h | 0 h | 1.25 h | Planned | — | [F-020-T11](#f-020-t11) | bricks-adoption | 🤖 | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) queue 2026-12-15: skipped, bricks gap recorded; [PR #183](https://github.com/voidbrain/Grover/pull/183) skipped, waits on bricks:F-077-T01; [PR #235](https://github.com/voidbrain/Grover/pull/235) bricks:F-077-T01 met; [PR #237](https://github.com/voidbrain/Grover/pull/237) recorded |
| 🟢 Small | <a id="f-020-t10"></a>F-020-T10 — Move the client from bricks 0.33.0 to 0.41.0 | 1 h | 0 h | 0.25 h | Implemented; verification pending | — | — | bricks-adoption | 🤖 | [PR #235](https://github.com/voidbrain/Grover/pull/235) implemented |
| 🟡 Medium | <a id="f-020-t11"></a>F-020-T11 — Primitives, part 2: inputs and selects | 1.25 h | 0 h | 1.25 h | Planned | [F-020-T03](#f-020-t03) | [F-020-T12](#f-020-t12) | bricks-adoption | ⏳ 🤖 | — |
| 🟢 Small | <a id="f-020-t12"></a>F-020-T12 — Primitives, part 3: switch and badges | 0.5 h | 0 h | 0.5 h | Planned | [F-020-T11](#f-020-t11) | [F-020-T04](#f-020-t04) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t04"></a>F-020-T04 — Setup pages: form field, data table, card and confirm dialog | 3 h | 0 h | 3 h | Planned | [F-020-T12](#f-020-t12), `bricks:F-003-T02`, `bricks:F-003-T04`, `bricks:F-003-T06` | [F-020-T05](#f-020-t05) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t05"></a>F-020-T05 — Dashboard and room card: card, status rows, empty state, dialog | 3 h | 0 h | 3 h | Planned | [F-020-T04](#f-020-t04), `bricks:F-003-T04`, `bricks:F-003-T05` | [F-020-T06](#f-020-t06) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t06"></a>F-020-T06 — Plant page, probe page and rig map on bricks | 2 h | 0 h | 2 h | Planned | [F-020-T05](#f-020-t05) | [F-020-T07](#f-020-t07) | bricks-adoption | ⏳ 🤖 | — |
| 🟡 Medium | <a id="f-020-t07"></a>F-020-T07 — Contribute segmented control and stat tile to bricks, then use them | 3 h | 0 h | 3 h | Planned | [F-020-T06](#f-020-t06) | [F-020-T08](#f-020-t08) | bricks-adoption | ⏳ 🤖 | — |
| 🟢 Small | <a id="f-020-t08"></a>F-020-T08 — Owner: look at the client on bricks, phone and desktop | 0 h | 0 h | 0 h agent + 0.5 h owner | Planned | [F-020-T07](#f-020-t07) | — | bricks-adoption | ⏳ 🧑‍🔧 | — |
| 🟣 Very large | **Total** | 18 h (11 of 12 steps) | 0 h (0 of 12 steps recorded) | 14.25 h agent + 0.5 h owner | 3 of 12 completed | | | | | |

<details><summary>Done steps (3)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-020-t01"></a>F-020-T01 — Check the bricks mapping against its first release | 1 h | 0 h | Completed | [PR #41](https://github.com/voidbrain/Grover/pull/41) mapping check |
| — | <a id="f-020-t02"></a>F-020-T02 — Pin @voidbrain/bricks and adopt its tokens with a Grover theme | 2 h | 0 h | Completed | [PR #42](https://github.com/voidbrain/Grover/pull/42) tokens and Grover theme |
| — | <a id="f-020-t09"></a>F-020-T09 — Move the client from bricks 0.5.0 to the current release | — | 0 h | Completed | [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #142](https://github.com/voidbrain/Grover/pull/142) bricks 0.33.0 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md) · [Notes](work/notes/F-020/)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #41](https://github.com/voidbrain/Grover/pull/41) mapping check · F-020-T02: [PR #42](https://github.com/voidbrain/Grover/pull/42) tokens and Grover theme · F-020-T03: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #176](https://github.com/voidbrain/Grover/pull/176) queue 2026-12-15: skipped, bricks gap recorded; [PR #183](https://github.com/voidbrain/Grover/pull/183) skipped, waits on bricks:F-077-T01; [PR #235](https://github.com/voidbrain/Grover/pull/235) bricks:F-077-T01 met; [PR #237](https://github.com/voidbrain/Grover/pull/237) recorded · F-020-T09: [PR #122](https://github.com/voidbrain/Grover/pull/122) 2026-12-13 gap review proposals 6, 16; [PR #142](https://github.com/voidbrain/Grover/pull/142) bricks 0.33.0 · F-020-T10: [PR #235](https://github.com/voidbrain/Grover/pull/235) implemented. — |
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

## Other changes

**Reconciliation, 2026-12-23 (main `912508d`).** PRs #191–#218 merged on green CI; B-035, B-042 and F-116 closed.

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
