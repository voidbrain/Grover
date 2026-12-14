// F-024-T01: each failing fixture must make the checker exit 1; the valid one exits 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tool = fileURLToPath(new URL('../check-threat-map.mjs', import.meta.url));
const fixture = (name) => fileURLToPath(new URL(`./fixtures/threat-map/${name}/`, import.meta.url));
const run = (name) => spawnSync(process.execPath, [tool], { cwd: fixture(name), encoding: 'utf8' });

test('a valid map passes', () => {
  assert.equal(run('valid').status, 0);
});

test('a missing map fails (F-024-T02)', () => {
  const r = run('no-map');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No threat map/);
});

test('a row with neither a test nor a gap record fails', () => {
  const r = run('no-evidence');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ASI01/);
});

test('a cited test file that does not exist fails', () => {
  const r = run('missing-test');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /tests\/missing\.mjs/);
});

test('a gap that cites a closed record fails', () => {
  const r = run('closed-gap');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /F-902/);
});

test('a map with no risk rows fails: it would check nothing', () => {
  const r = run('no-rows');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no risk rows/);
});

test('a row whose id is misspelt fails instead of being skipped', () => {
  const r = run('bad-id');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ASI-01: a risk id/);
});

test('a row without a trailing pipe still reads its last cell, and another repository\'s record is no gap here', () => {
  const r = run('foreign-gap');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ASI01: no cited test and no gap record/);
});
