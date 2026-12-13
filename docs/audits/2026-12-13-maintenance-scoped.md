# Audit: maintenance-scoped, 2026-12-13

## Baseline

Commit `79765f47b94ad6d78fa63fea163eaac9a779997f`; scoped audit (security, delivery). Not a full audit: code, logic, tests, documentation, harness and backlog are not reviewed here, and the full audit stays F-021-T01.

## Scope and method

Run because the periodic audit was due (last 2026-11-25, every 7 days) together with the coordinator's due maintenance activities for Grover on 2026-12-13: security alerts, dependency currency, scheduled workflows, estimate calibration. Method: read every open code-scanning and Dependabot alert with `gh api`, the flagged lines, `npm audit`, the scheduled Maintenance freshness runs and their logs, the latest main CI, CodeQL and Backlog views runs, and `node tools/maintenance.mjs check` on the baseline.

## Results

| Area | Result | Evidence | Limits |
|---|---|---|---|
| security | checked | 4 code-scanning alerts and 1 Dependabot alert read with `gh api`; flagged lines read; `npm audit` 0 vulnerabilities after the css-what bump | Static alerts and advisories only; no penetration test, no live hub or agent checked |
| delivery | checked | Scheduled Maintenance freshness failed 2026-12-11 to 2026-12-13 with "Maintenance review missing, stale"; the receipt refreshed 2026-12-13 20:46 UTC (F-033-T01, #118) and `maintenance.mjs check` passes on the baseline; main CI, CodeQL and Backlog views green on `79765f4` | The next scheduled run (2026-12-14) is not yet seen; deploy to Calvary not run |

## Findings

1. Code-scanning #1 (js/polynomial-redos, `slugify` in `packages/contracts/src/kinds.ts`): fixed here; the trim matches one dash, the only run left after the collapse, so the result is unchanged (tests in `packages/contracts/test/plants.test.ts`).
2. Code-scanning #4 (js/incomplete-multi-character-sanitization, a test helper): fixed here; comment removal repeats until nothing changes.
3. Dependabot #68 (css-what < 8.1.0, dev, transitive via beasties): lockfile bump here; supersedes Dependabot PR #119.
4. Code-scanning #2 (js/regex-injection in the copied `tools/work-usage.mjs`): the input is validated before the pattern is built; fixed in the template (project-harness:B-142), closes on the next reconcile.
5. Code-scanning #3 (js/insufficient-password-hash, `store.ts:50`): SHA-256 of a 192-bit random agent token, not a password; a slow hash adds nothing. False positive: dismissal is the owner's decision (B-024).
6. Scheduled Maintenance freshness failures 2026-12-11 to 2026-12-13: cause was the stale maintenance receipt, refreshed in #118; no change needed.

## Recommendations

Dismiss #3 as a false positive (owner). Keep F-021-T01 for the next full audit.

## Backlog references

B-024 (alerts), F-021-T01 (full audit), F-022-T03 (token and skills reviews), project-harness:B-142.

## Checks performed

`gh api` code-scanning and Dependabot alerts; `npm audit`; `gh run list --event schedule`; `gh run view --log-failed`; `node tools/maintenance.mjs check`; the repository's checks before the PR.

## Deferred work

Full audit (F-021-T01); confirmation that the 2026-12-14 scheduled run passes.

## Limits

Scoped to security and delivery. Alert counts as of 2026-12-13.
