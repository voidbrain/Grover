import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// B-031: every caller of /api and /mcp shows a token; a read-only token reads and nothing else.
let hub: RunningHub;
let base: string;
let full: string;
let read: string;
const dirs: string[] = [];

const mcp = async (token: string | null, method: string, params: unknown) => {
  const res = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  return { status: res.status, json: (await res.json()) as any };
};

before(async () => {
  hub = await startHub(loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, timezone: 'UTC' }));
  seedDemo(hub.store, 'pi-1');
  base = `http://127.0.0.1:${hub.httpPort}`;
  full = hub.store.issueApiToken('dashboard', 'full');
  read = hub.store.issueApiToken('nerv', 'read');
});
after(async () => {
  await hub.close();
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test('the API and /mcp refuse a call with no token or an unknown one, and say which', async () => {
  const none = await fetch(`${base}/api/snapshot`);
  assert.equal(none.status, 401);
  assert.equal(((await none.json()) as any).reason, 'missing');
  const wrong = await fetch(`${base}/api/snapshot`, { headers: { authorization: 'Bearer not-a-real-token' } });
  assert.equal(wrong.status, 401);
  assert.equal(((await wrong.json()) as any).reason, 'wrong');
  assert.equal((await mcp(null, 'tools/list', {})).status, 401);
  assert.equal((await mcp('not-a-real-token', 'tools/list', {})).status, 401);
  // A path the router decodes to an API route is still an API route.
  assert.equal((await fetch(`${base}/%61pi/snapshot`)).status, 401);
  const ok = await fetch(`${base}/api/snapshot`, { headers: { authorization: `Bearer ${full}` } });
  assert.equal(ok.status, 200);
});

test('a token is stored only as its hash, and issuing it again replaces it', () => {
  const rows = hub.store.db.prepare('SELECT * FROM api_tokens').all() as Record<string, unknown>[];
  for (const row of rows) assert.ok(!Object.values(row).some((v) => [full, read].includes(String(v))));
  const store = new Store(openDb(':memory:'));
  const first = store.issueApiToken('dashboard', 'full');
  const second = store.issueApiToken('dashboard', 'read');
  assert.equal(store.apiClient(first), null, 'the old token stops working');
  assert.throws(() => store.issueApiToken('dev', 'full', 'short'), /32 characters/, 'a given token is never weak');
  assert.deepEqual(store.apiClient(second), { name: 'dashboard', scope: 'read' });
});

test('a read-only token reads the API but changes nothing', async () => {
  const headers = { authorization: `Bearer ${read}`, 'content-type': 'application/json' };
  assert.equal((await fetch(`${base}/api/snapshot`, { headers })).status, 200);
  const refused = await fetch(`${base}/api/rooms/grow-1/mode`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ mode: 'silent' }),
  });
  assert.equal(refused.status, 403);
  assert.match(((await refused.json()) as any).error, /read-only/);
  assert.equal(hub.store.getRoom('grow-1').mode, 'normal');
});

test('a read-only MCP client is offered the read tools only and cannot call a write tool', async () => {
  const listed = (await mcp(read, 'tools/list', {})).json.result.tools as { name: string; annotations: any }[];
  assert.ok(listed.some((t) => t.name === 'grover_alerts'));
  assert.ok(
    listed.every((t) => t.annotations?.readOnlyHint === true),
    'no tool that changes state',
  );
  const call = await mcp(read, 'tools/call', {
    name: 'grover_set_mode',
    arguments: { roomId: 'grow-1', mode: 'silent' },
  });
  assert.ok(call.json.error || call.json.result?.isError, 'the write tool is not there');
  assert.equal(hub.store.getRoom('grow-1').mode, 'normal');
  const all = (await mcp(full, 'tools/list', {})).json.result.tools as { name: string }[];
  assert.ok(
    all.some((t) => t.name === 'grover_set_mode'),
    'a full token gets every tool',
  );
});

test('pairing a browser sets an HttpOnly cookie that later calls carry, and reading the session renews it', async () => {
  const pair = (token: string) =>
    fetch(`${base}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    });
  const bad = await pair('not-a-real-token');
  assert.equal(bad.status, 401);
  assert.equal(bad.headers.get('set-cookie'), null);
  const res = await pair(full);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { name: 'dashboard', scope: 'full' });
  const cookie = res.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=\d{8}/, 'it lasts long enough to forget it');
  const jar = cookie.split(';')[0]!;
  const snapshot = await fetch(`${base}/api/snapshot`, { headers: { cookie: jar } });
  assert.equal(snapshot.status, 200);
  const session = await fetch(`${base}/api/session`, { headers: { cookie: jar } });
  assert.equal(session.status, 200);
  assert.match(session.headers.get('set-cookie') ?? '', /Max-Age=\d{8}/, 'each visit renews it');
});

test('pairing through the tailnet name marks the cookie Secure', async () => {
  const tailnet = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      timezone: 'UTC',
      allowedHosts: ['grover.example.test'],
    }),
  );
  try {
    const token = tailnet.store.issueApiToken('dashboard', 'full');
    // `fetch` will not set Host, so ask the Fastify app directly as `tailscale serve` would.
    const res = await tailnet.http.inject({
      method: 'POST',
      url: '/api/session',
      headers: { host: 'grover.example.test', 'content-type': 'application/json' },
      payload: JSON.stringify({ token }),
    });
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers['set-cookie']), /; Secure/);
    // A caller that claims a loopback Host still gets a Secure cookie: the configuration decides, not the request.
    const local = await tailnet.http.inject({
      method: 'POST',
      url: '/api/session',
      headers: { host: `127.0.0.1:${tailnet.httpPort}`, 'content-type': 'application/json' },
      payload: JSON.stringify({ token }),
    });
    assert.match(String(local.headers['set-cookie']), /; Secure/);
  } finally {
    await tailnet.close();
  }
});

test('`npm run hub -- token <name>` prints the token once with the dashboard link, and stores only its hash', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grover-token-'));
  dirs.push(dir);
  const db = join(dir, 'hub.sqlite');
  const out = execFileSync(process.execPath, ['apps/hub/src/main.ts', 'token', 'nerv', '--read-only'], {
    env: { ...process.env, GROVER_DB: db, GROVER_ALLOWED_HOSTS: 'grover.example.test' },
    encoding: 'utf8',
  });
  const token = /token: (\S+)/.exec(out)?.[1];
  assert.ok(token && token.length >= 32, out);
  assert.ok(out.includes(`https://grover.example.test/#token=${token}`), out);
  const store = new Store(openDb(db));
  assert.deepEqual(store.apiClient(token), { name: 'nerv', scope: 'read' });
  store.db.close();
});
