import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';

// B-025: the README's agent registration command is replayed against a hub exactly as written.
let hub: RunningHub;
let token: string;
before(async () => {
  hub = await startHub(loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, timezone: 'UTC' }));
  token = hub.store.issueApiToken('dashboard', 'full');
});
after(async () => hub.close());

/** Splits a shell command into words, honouring single and double quotes. */
const words = (command: string): string[] =>
  [...command.matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);

test('README "Register the agent" curl command issues an agent token', async () => {
  const readme = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');
  const line = readme.split('\n').find((l) => l.includes('Register the agent'));
  assert.ok(line, 'README has the "Register the agent" step');
  const command = /`(curl [^`]+)`/.exec(line)?.[1];
  assert.ok(command, 'the step names a curl command');
  const args = words(command).slice(1);
  let method = 'GET';
  let url = '';
  let body: string | undefined;
  const headers: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-X') method = args[++i];
    else if (a === '-H') {
      const [name, ...value] = args[++i].split(':');
      headers[name.trim().toLowerCase()] = value.join(':').trim();
    } else if (a === '-d') {
      body = args[++i];
      if (method === 'GET') method = 'POST';
      headers['content-type'] ??= 'application/x-www-form-urlencoded';
    } else url = a;
  }
  headers.authorization = headers.authorization.replace('<token>', token);
  const res = await fetch(`http://${url.replace('localhost:8080', `127.0.0.1:${hub.httpPort}`)}`, {
    method,
    headers,
    body,
  });
  assert.equal(res.status, 200, `the README command is refused: ${await res.clone().text()}`);
  const json = (await res.json()) as { agentId: string; token: string };
  assert.equal(json.agentId, 'pi-1');
  assert.ok(json.token.length > 0);
});
