// B-032: with `audit.dependencies: "enforce"` (this project's setting), a high or critical advisory in a production
// dependency fails the audit, so CI fails. `npm` is replaced by a stub that prints a canned `npm audit --json` answer.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = fileURLToPath(new URL('../dependency-audit.mjs', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));

const dirs = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function audit(setting, vulnerabilities) {
  const dir = mkdtempSync(join(tmpdir(), 'grover-audit-'));
  dirs.push(dir);
  writeFileSync(join(dir, '.harness.json'), JSON.stringify({ audit: { dependencies: setting } }));
  const answer = JSON.stringify({
    metadata: { vulnerabilities: { critical: 0, high: 0, moderate: 0, low: 0, ...vulnerabilities } },
    vulnerabilities: vulnerabilities.high ? { 'invented-pkg': { severity: 'high' } } : {},
  });
  writeFileSync(join(dir, 'answer.json'), answer);
  writeFileSync(join(dir, 'npm'), `#!/bin/sh\ncat "${join(dir, 'answer.json')}"\n`);
  chmodSync(join(dir, 'npm'), 0o755);
  return spawnSync(process.execPath, [tool], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}` },
  });
}

test('this project enforces the dependency audit (owner 2026-12-14, "ci fail ok")', () => {
  assert.equal(JSON.parse(readFileSync(join(root, '.harness.json'), 'utf8')).audit.dependencies, 'enforce');
});

test('enforce: a high advisory in a production dependency fails', () => {
  const r = audit('enforce', { high: 1 });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /1 high in production dependencies: invented-pkg/);
});

test('enforce: no high or critical advisory passes', () => {
  assert.equal(audit('enforce', { moderate: 2 }).status, 0);
});
