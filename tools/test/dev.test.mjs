// B-031-T02: the dev stack never prints the API token; the pairing link goes to a private file (CodeQL js/clear-text-logging).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dev = fileURLToPath(new URL('../dev.ts', import.meta.url));
const token = 'dev-token-for-the-test-0123456789abcdef';

test('console output carries no token; the link file does, mode 0600', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'grover-dev-'));
  const child = spawn(process.execPath, [dev], {
    env: { ...process.env, GROVER_DEV_DIR: dir, GROVER_DEV_TOKEN: token, GROVER_HTTP_PORT: '0', GROVER_MQTT_PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  try {
    await new Promise((resolve, reject) => {
      const done = (settle, error) => {
        clearTimeout(timer);
        clearInterval(poll);
        settle(error);
      };
      const timer = setTimeout(() => done(reject, new Error(`dev stack did not start:\n${out}`)), 30000);
      const poll = setInterval(() => {
        if (out.includes('mqtt mqtt://')) done(resolve);
      }, 100);
      child.once('exit', () => done(reject, new Error(`dev stack exited:\n${out}`)));
    });
    assert.ok(!out.includes(token), 'the token must not reach the console');
    assert.ok(!out.includes('#token='), 'no link with a token on the console');
    const file = join(dir, 'pairing-link.txt');
    assert.match(out, new RegExp(`Pairing link written to .*pairing-link\\.txt`));
    assert.ok(readFileSync(file, 'utf8').includes(`#token=${token}`));
    assert.equal(statSync(file).mode & 0o777, 0o600);
  } finally {
    child.kill('SIGINT');
    await new Promise((r) => (child.exitCode === null ? child.once('exit', r) : r()));
    rmSync(dir, { recursive: true, force: true });
  }
});
