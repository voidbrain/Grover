import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// B-028: past 5000 readings the readings answer keeps one reading per time bucket, so the probe page's min, avg and
// max come from the hub's stats over every stored reading instead.
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
let hub: RunningHub;
let base: string;
let auth: Record<string, string>;

before(async () => {
  hub = await startHub(
    loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, clientDir: '/nonexistent', timezone: 'UTC' }),
  );
  seedDemo(hub.store, 'pi-1');
  base = `http://127.0.0.1:${hub.httpPort}`;
  auth = { authorization: `Bearer ${hub.store.issueApiToken('test', 'full')}` };
});
after(() => hub.close());

test("a 30-day range's stats count every stored reading, a spike inside a downsampled bucket included", async () => {
  // Invented: 30 days of EC at 5-minute cadence, one short spike and one dip between two kept readings.
  const now = Math.floor(Date.now() / MINUTE) * MINUTE;
  const since = now - 30 * DAY;
  for (let at = since; at <= now; at += 5 * MINUTE) {
    const i = (at - since) / (5 * MINUTE);
    hub.store.addReading({ probeId: 'ec', at, value: i === 4001 ? 3.9 : i === 2000 ? 0.2 : 1.2 + (i % 7) / 10 });
  }
  const kept = (await (
    await fetch(`${base}/api/probes/ec/readings?since=${since}&until=${now}`, { headers: auth })
  ).json()) as {
    value: number;
  }[];
  assert.ok(!kept.some((r) => r.value === 3.9 || r.value === 0.2), 'neither spike nor dip is kept');

  const res = await fetch(`${base}/api/probes/ec/stats?since=${since}&until=${now}`, { headers: auth });
  assert.equal(res.status, 200);
  const stats = (await res.json()) as { n: number; min: number; avg: number; max: number };
  const all = hub.store.readings('ec', since, now, Number.MAX_SAFE_INTEGER).map((r) => r.value);
  assert.equal(stats.n, all.length);
  assert.equal(stats.min, 0.2);
  assert.equal(stats.max, 3.9);
  assert.ok(Math.abs(stats.avg - all.reduce((a, b) => a + b, 0) / all.length) < 1e-9);
});

test('a range with no readings has no stats', async () => {
  const res = await fetch(`${base}/api/probes/ec/stats?since=0&until=1`, { headers: auth });
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'null');
});
