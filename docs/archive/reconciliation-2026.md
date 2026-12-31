# Reconciliation log — 2026

Entries moved from the "Other changes" section of the [active backlog](../BACKLOG.md), newest first. Dated evidence, not current status.

## 2026-11-25

**Reconciliation, 2026-11-25 (main `911544e`).** PRs #33, #34 and #35 merged with green PR CI and green main runs after merge: F-008-T02 closed (#35). Harness reconciled from v10.9.0 to v10.20.0 (#36, owner-approved 2026-11-25; built backlog views not adopted), which sets `conventions.sourceDirs` to `apps/client/src`: B-002 closed.

**Reconciliation, 2026-11-25 (main `b62a29b`).** PRs #30, #31 and #32 merged with green PR CI and green main runs after merge: B-007 closed (#32); F-019 stays Implemented until the owner installs the app. B-002-T01 closed on the owner's decision; B-002-T02 waits on project-harness:F-098-T01 (released).

## 2026-11-24

**Reconciliation and step plans, 2026-11-24 (main `8e5da72`).** PRs #18–#22 and #25–#29 merged with green PR CI (main ran green after each merge except #18, whose e2e read test raced scheduled reads until #19 fixed it): B-004 and B-005 closed; the F- records they carry stay Implemented until the owner tries them; B-006 (from #27) F-017 (from #28), F-018 and B-007 (from #29) moved to their sources. Records moved to source files (`docs/work/records`), and every active record now has its steps in `docs/work/tasks` (owner decision 2026-11-24: `workItems.featurePlans`). Review: independent fresh-context review of #30 by the coordinator, 2026-11-24: no blocker; 3 should-fix (external dependencies shown as ready, unverified green-after-merge claims, F-006 PR number checked: #16 is correct) and 4 minor wording points, all fixed in #30; the NERV waits point at nerv:F-122-T02 and nerv:F-123-T02 (NERV PR #730, owner-approved).

## 2026-11-26 — main `07364a0`

PR #55 reconciles the harness to v10.24.1 (from 10.21.4); the owner authorised it in chat on 2026-11-26 ("ok to all") although the template backlog is not empty. CI pending at this entry.

## 2026-11-26 — harness v10.24.2

PR #58 reconciles the harness to v10.24.2 (from 10.24.1; project-harness B-129). The owner approved on 2026-11-26 ("yep") that coordinator-only harness files are not copied into ordinary projects: the copies of the solution dashboard, refresh and gaps pages are deleted and dropped from `.harness.json` `copied`; the procedures table and `solution-profile.md` name them as coordinator paths; AGENTS.md's solution-profile row no longer says "(refresh inside)". CI pending at this entry.

## 2026-11-27 — main `740b782`

PRs #45–#72 merged on green CI. Closed B-006 (#44), B-008 (#38, >28 green CI runs), B-010 (#39), B-011 (#50) and F-010 (#46, #47), plus steps F-008-T04 (#53), F-009-T01 (#48) and F-022-T01/T02/T04 (#50, #51); #55, #58 harness reconciles (no record).

## 2026-11-27 — main `f616a30`

PR #75 merged on green CI: it closed and archived B-017 and F-012 on the owner's 2026-11-27 evidence (records only, so no active record names it).

## 2026-12-01 — main `c7555eb`

PRs #76 (F-029 bricks 0.5.0 charts) and #77 (relative harness template path) merged on green CI. Reconciling `project-harness v10.26.0` (from v10.24.2: optional step `runner` field, B-127, F-110).

## 2026-12-03 — harness v10.27.0

PR [#81](https://github.com/voidbrain/Grover/pull/81) reconciles `project-harness` to v10.27.0 (from v10.26.0: optional step `areas` field in work-items/parallel-work/steps). One-time owner exception (🚦 Coordinator:F-035-T01): reconciled although the harness backlog is not empty; 10.27.1 and 11.0.0 skipped.

## 2026-12-03 — areas (🚦 Coordinator:F-035-T03)

PR [#82](https://github.com/voidbrain/Grover/pull/82) adds `docs/areas.json` (this project's ordered area list) and tags every open step with its record's area. Owner decision 2026-12-03; the owner confirms the lists in 🚦 Coordinator:F-035-T04.

## 2026-11-26 — main `2eceb42` (moved from Other changes)

**Reconciliation, 2026-11-26 (main `2eceb42`).** PRs #37-#44 merged on green PR CI: B-008, B-009, B-010, F-020 and B-006 work as named in their records. Harness reconciled from v10.20.0 to v10.21.4 (#45): F-099 closed.

## 2026-12-05 — main `87c13fe`

PRs #76–#103 merged on green CI (#95, #96 Dependabot still open, B-023). Records named by each: #76 F-029; #79 F-030; #80 F-031; #83 F-006, F-007, F-011, F-013; #84 B-009; #85 F-011, B-018; #86 F-006, B-019; #87 F-007; #88 F-013; #89 F-016; #90 F-014, B-020, B-021; #91, #103 B-012; #92, #99 F-028; #93 F-025; #94, #98 B-022; #97 B-018; #100 B-019; #101 B-020; #102 B-021. No record: #77 (relative harness path), #78 (harness v10.26.0), #81 (harness v10.27.0), #82 (areas), already logged above. This PR (#104) closes F-006, F-007, F-011, F-013 (agent tries, T03), B-012, B-018, B-019, B-020, B-021, B-022 (merged fixes) and opens B-023.

## 2026-12-13 — main `bbe176d`

Health sweep #120: PRs #95–#118 (17) merged with no failing check. Harness reconcile not done here.

[#120](https://github.com/voidbrain/Grover/pull/120), records only, solution health sweep of 2026-12-13 on main `bbe176d`: the CI of every PR merged since the previous entry was read (none failed); PRs named by no record until this entry, all records-only sweeps, reconciles, releases or dependency bumps: #113, #114 (closing and verify sweeps).

Kept implemented: F-030-T02 (the live Calvary hub visual check).

Conversion check: the backlog built at 221853b and at bbe176d (after #118) compared per record: all 23 records present, no step lost its status, PRs or dependencies, every record PR reference is still in the JSON and prose sources.

## 2026-12-14 — main `1d5ff26`

PRs #120–#125 merged on green CI. #120: records-only health sweep, no record; #121: B-024, F-022; #122: B-025, F-020, F-100; #123: B-024, F-033, F-101; #124: F-033, F-102; #125: B-026, B-027, F-021.

Records-only reconciliation sweep [#128](https://github.com/voidbrain/Grover/pull/128): closed F-021-T01, F-022-T03, F-101-T01, F-102-T01 and B-024-T01 on their merged PRs and green CI; F-022, F-101 and F-102 close. B-024 stays open on B-024-T02, the owner's dismissal decision for code-scanning #3 (#1, #2, #4 and Dependabot #66–#68 read fixed). F-033-T01 moves from planned to implemented on #118, #123 and #124; the UI baseline waits on project-harness:F-139-T04 and audit.enforce is F-021-T02. Kept implemented: F-030-T02, its check is on the Calvary hub, which F-029-T03 has not updated yet.

## 2026-12-14 — main `bda4259`

PRs #126, #127, #128, #129 merged on green CI. #126: F-008; #127: B-026, B-028; #128: B-024, F-033; #129: F-021.

Owner decisions of 2026-12-14, records PR [#131](https://github.com/voidbrain/Grover/pull/131): B-024-T02 closed (code-scanning #3 dismissed as false positive by the owner) and B-024 closes; B-027-T01 implemented ("remove only": the real tailnet host replaced with a placeholder, history not rewritten).

## 2026-12-14 — step categories (🦺 Harness:F-127-T03)

[#136](https://github.com/voidbrain/Grover/pull/136), records only: every step names its category, from `work-items.mjs categories` and the owner's answer of 2026-12-14 (only the rows without a proposal named); `workItems.categoryRequired: true` records the project as migrated. 52 open steps: 31 code, 18 owner-check, 3 docs. 86 verified and closed steps: 57 code, 19 docs, 10 owner-check.

## 2026-12-14 — merge train #146

Merge train #146: #143, #145, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-14 — main `f334bb9`

Closing sweep, records only ([#153](https://github.com/voidbrain/Grover/pull/153)): PRs #130–#150 merged on green CI (main run 49318625424, e2e 19 passed; no retried test). Closed B-030, F-009, F-021, F-105 and the steps F-008-T05, F-008-T06, F-020-T09, F-024-T01, F-026-T01, F-027-T01, F-103-T01, F-104-T02. Kept implemented: F-030-T02, F-033-T01, F-104-T01.

## 2026-12-14 — merge train #162

Merge train #162: #156, #157, #158, #159, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-14 — merge train #168

Merge train #168: #167, #161, #165, #166, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-14 — merge train #170

Merge train #170: #163, #164, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-14 — merge train #174

Merge train #174: #171, #172, #173, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-16 — harness v14.8.0

PR #184 (F-112-T01) reconciles the harness to v14.8.0 (from 14.5.2): 17 copied tools and two procedure pages re-copied, parallel-work-tasks.md (copied) and records-json.md (adapted) added, the AGENTS.md style-guide line, BACKLOG-RULES.md, records.md, STYLE-GUIDE.md (`<!-- style-entries -->`) and the CI concurrency block carried over by hand. `liveIndex.repo` and `lander.gateJobs` not set. CI pending at this entry.

## 2026-12-16 — closing sweep, main `eeb8a22`

PRs #130 to #184 merged on green CI; each is named by a record or step except the merge trains #146, #162, #168, #170 and #174 (they carry the PRs they list, each named by its own record), the records-only #153 (closing sweep 2026-12-14) and #136 (step categories written for Harness:F-127-T03, a project-wide task migration). Closed: 18 steps (B-025-T01, B-031-T02, F-008-T08, F-023-T01 and T02, F-024-T02, F-026-T02, F-027-T02 and T03, F-028-T04, F-032-T01 and T03, F-104-T03 to T07, F-112-T01) and 13 records (B-025, F-023, F-024, F-027, F-028, F-104, F-106 to F-112), each on its PR, a named test or file, and green CI (the e2e job green in every recent run). This sweep is PR #185. Kept open: F-026-T04 (the Mac job is loaded in F-026-T06), F-029-T05 and F-030-T02 (owner decides), F-033-T01 (UI baseline), and every owner step.

## 2026-12-16 - Harness 14.8.1

Patch reconcile 14.8.0 -> 14.8.1 (lane HP, B-195, #186): tools/work-items.mjs copied from the v14.8.1 tag; .harness.json lists records-json.md as adapted and parallel-work-tasks.md as copied. Maintenance review recorded; check-harness --strict matches v14.8.1.

## 2026-12-20 - full audit

Full audit at main `6299a47` (PR #194, records and report only): `docs/audits/2026-12-20-full.md`, all eight areas checked; B-034 to B-039 opened (five confirmed defects, one hypothesis under Investigate), a note on F-020, one open proposal. Ordered by the owner's full maintenance sweep of 2026-12-20. CI pending at this entry.
## Archived Other changes

Moved verbatim from the ledger's Other changes on 2026-12-21 (backlog reconcile, PR #193):

**Reconciliation, 2026-12-05 (main `87c13fe`).** PRs #76–#103 merged on green CI; ten records closed on agent tries and merged fixes (F-006, F-007, F-011, F-013, B-012, B-018–B-022); B-023 opened for the Dependabot alerts.

## 2026-12-21 — main `6299a47`

Backlog reconcile (PR #193, records only). PRs #185–#190 merged on green CI (ci:status 2026-12-21). F-033 closed: its Check met by #118, #123, #124; the UI baseline part moves to F-103-T02 (Bricks 0.38.0 still ships no ui-roles.json), Bricks per screen stays with F-020. Notes older than the last reconcile moved verbatim from F-020 and F-026 to evidence-2026.md (record budget). B-033-T01 is left to the derived-closing PR #191. Kept open with reasons already in their steps: F-008-T07 and F-026-T04 (owner check, and the 36 h threshold and plist parts), F-029-T05 (owner decides), F-030-T02 (not checked on Calvary), every owner step.
## 2026-12-20 - Harness 14.9.0

Minor reconcile 14.8.1 -> 14.9.0 (F-113-T01, PR #192), 14.8.2 included; the owner's full maintenance sweep of 2026-12-20 ("full sweep, all repos, distributed") authorises it although the template backlog is not empty. 13 copied files re-copied from the tag; the adapted backlog pages, AGENTS.md (sweep exception) and angular.md carried by three-way merge, every project line kept. UI baseline still waits on Bricks' role map (F-103-T02). CI pending at this entry.

## 2026-12-21 — main `c2e4c12`

Closing sweep #199, records only, against PRs #192, #193, #194 and #191, all merged on green CI: F-113-T01 closed (#192); B-033 (its step closed by derived-closing #191) and F-113 archived. #193 and #194 were the reconcile and the full audit of 2026-12-20 (B-034 to B-039).

Kept implemented: F-008-T07 (owner phone check), F-026-T04 (36 h threshold and plist parts), F-029-T05 (owner decides), F-030-T02 (visual, not checked on Calvary). Audit not due: check:audits reads every area fresh (full report 2026-12-20).
## 2026-12-21 — merge train #201

Merge train #201: #196, #197, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-21 — merge train #208

Merge train #208: #204, #205, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.

## 2026-12-22 — main `fca91f11`

Records only, against PRs #204 and #205 (merge train #208, CI green on main): B-036 and B-037 closed and archived with their steps. B-042 opened: a genuine late event of a deleted or moved actuator is dropped with a false fault since #204; its fix is B-042-T01. The other records and the ledger header were not reviewed here.

## 2026-12-22 — main `2fbfd1f`

Closing sweep #213, records only. PRs #191–#194, #199, #201, #203, #206, #208 and #209 merged on green CI. Closed and archived B-038 (#206) and B-039 (#197).

One main run failed, 50868541206 at a1f968f (#206, documentation only): the coverage check read apps/agent functions at 82.6%, more than 2 points under the 85.2% baseline. The run before it was near the limit; the agent tests of #205 raised the figure and main is green since #208. Nothing to fix.

Left: B-035-T01 to the derived-closing PR #202, whose CI failed on the B-041 timeout; F-008-T07 (owner phone check with the app closed); F-026-T04 (the alert fires after 48 h, the acceptance says 36 h; the launchd plist is not written); F-029-T05 (owner decides on localStamp); F-030-T02 (not looked at on Calvary).

## 2026-12-23 — main `912508d`

Closing sweep #219, records only: PRs #191–#194, #199, #201, #203, #206, #208–#210, #212–#215 and #218 merged on green CI. Closed B-035, B-042 and F-116. Replaces the derived-closing PR #202.

## 2026-12-28 — main `74ef0a5`

Records only: PRs #195, #211, #219 to #232 and #234 to #237 merged on green CI. Closed B-041, B-047 to B-053, F-015 and F-115, each checked on this main. The session that closed them built B-041 and B-047 to B-053 in whole or in part (#211, #228, #229, #230); their steps were closed before by reviewers who did not build them (#232; B-049-T01 in #229), who saw the tests fail without the fixes. It built neither F-015 nor F-115. Everything was seen on mock drivers or a fake pinctrl; nothing ran on a real tent.

Opened from what the closed records left: B-056 (a probe whose port never closes keeps every later setting from being applied; run on mock drivers) and B-057 (the test of Stop all after a reconnect).

Not reviewed here: B-034-T01, B-040-T01, B-043-T01, B-054-T01, B-055-T01 and F-020-T10 (merged, still implemented), F-008-T07, F-026-T04, F-029-T05 and F-030-T02 (as on 2026-12-22). #216 (hono), #217 (domutils) and #233 (derived closing) are open.

## 2026-12-28 — main `b4779aa`

#248, records only: #247 merged on green CI. Closed B-044, B-045, B-057 and B-058, and the steps F-020-T03 and F-118-T02, by a reader who built none of them.

Each hub fix was taken out on this main and its test failed. Two parts of B-044 have no test: the limit of 20 subjects per agent and the end of the hour. All on mock drivers; nothing ran on a real tent.

Still open: B-056 (both steps on main since #239; the closing reader built them, so someone else closes them), F-020 (the next controls are F-020-T11) and F-118 (F-118-T01, the Harness reconcile). #240 was closed without merging; #247 repairs the cause instead.

## 2026-12-31 — merge train #272

Merge train #272: #216, #217, #264, merged together from main and tested by one CI run; each PR keeps its own merge commit and its own record names.
