// A test that makes a temporary folder removes it: 8,744 of them stood on the owner's Mac on 2026-12-29.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** The files that make a temporary folder and have nothing that removes one: tempDir (tools/test/temp-dir.ts) does both. */
const leaving = (files) =>
  Object.entries(files)
    .filter(([, text]) => /\bmkdtemp(Sync)?\(/.test(text) && !/\brm(Sync)?\(/.test(text))
    .map(([name]) => name);

test('a test file that makes a temporary folder also removes it', () => {
  assert.deepEqual(leaving({ 'a.ts': 'mkdtempSync(x)', 'b.ts': 'mkdtempSync(x); rmSync(x)', 'c.ts': '' }), ['a.ts']);
  const names = execFileSync('git', ['ls-files', '-z', '--', '*.test.ts', '*.test.mjs', '*.spec.ts', '*/test/*'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter((n) => /\.(ts|mjs|js)$/.test(n));
  assert.ok(names.length > 20, 'the test files are found');
  assert.deepEqual(leaving(Object.fromEntries(names.map((n) => [n, readFileSync(n, 'utf8')]))), []);
});
