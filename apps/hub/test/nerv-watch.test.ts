import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Alert, LiveEvent } from '@grover/contracts';
import { Alerts } from '../src/alerts.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { NERV_SILENT_MS, NervWatch, seriousAtNight } from '../src/nerv-watch.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-008-T05: Grover tells the owner itself when NERV stops reading its alerts (🚦 Coordinator SOLUTION.md,
// "Heartbeat and producer fallback"). A fake clock in UTC; quiet hours are 22:00 to 07:00.

const MIN = 60_000;
const at = (hhmm: string, day = '2026-12-07') => Date.parse(`${day}T${hhmm}:00Z`);

function rig(dbPath = ':memory:', seed = true) {
  const store = new Store(openDb(dbPath));
  if (seed) seedDemo(store, 'pi-1');
  const clock = { now: at('10:00') };
  const bus = new Bus();
  const events: LiveEvent[] = [];
  bus.on((e) => events.push(e));
  const alerts = new Alerts(store, bus, () => clock.now);
  const watch = new NervWatch(store, bus, alerts, { timezone: 'UTC', now: () => clock.now });
  const notices = () => store.nervNotices();
  const phLow = () =>
    alerts.raise({
      key: 'probe:ph:below',
      roomId: 'grow-1',
      potId: null,
      level: 'warn',
      message: 'pH at 4.9, below 5.5.',
    });
  const agentOff = () =>
    alerts.raise({ key: 'agent:pi-1', roomId: 'grow-1', potId: null, level: 'bad', message: 'Agent pi-1 is offline.' });
  return { store, clock, bus, events, alerts, watch, notices, phLow, agentOff };
}

test('NERV never read: no outage and no notice (NERV not set up yet)', () => {
  const { clock, watch, notices } = rig();
  clock.now += 5 * 60 * MIN;
  watch.check();
  assert.deepEqual(notices(), []);
  assert.deepEqual(watch.view(), { lastReadAt: null, silent: false });
});

test('30 minutes without a read: one notice naming the last read and the open serious alerts, and the banner', () => {
  const { clock, watch, notices, phLow, agentOff, events } = rig();
  watch.read();
  const read = clock.now;
  phLow();
  agentOff();
  clock.now = read + NERV_SILENT_MS - 1;
  watch.check();
  assert.deepEqual(notices(), []);
  assert.equal(watch.view().silent, false);
  clock.now = read + NERV_SILENT_MS;
  watch.check();
  const [n, ...rest] = notices();
  assert.equal(rest.length, 0);
  assert.equal(n!.kind, 'silent');
  assert.equal(n!.lastReadAt, read);
  assert.deepEqual(
    n!.alerts.map((a) => a.key),
    ['probe:ph:below'],
    'serious only: an offline agent is minor',
  );
  assert.deepEqual(watch.view(), { lastReadAt: read, silent: true });
  const live = events.filter((e) => e.type === 'nerv');
  assert.equal(live.at(-1)?.type === 'nerv' && live.at(-1)?.notice?.kind, 'silent', 'the client hears it live');
  clock.now += 3 * 60 * MIN;
  watch.check();
  assert.equal(notices().length, 1, 'once per outage');
});

test('quiet hours: with nothing serious open the notice waits until 07:00; the banner shows at once', () => {
  const { clock, watch, notices, agentOff } = rig();
  clock.now = at('21:50');
  watch.read();
  agentOff();
  for (const t of ['22:20', '23:59']) {
    clock.now = at(t);
    watch.check();
  }
  clock.now = at('06:59', '2026-12-08');
  watch.check();
  assert.deepEqual(notices(), []);
  assert.equal(watch.view().silent, true, 'the banner does not wait');
  clock.now = at('07:00', '2026-12-08');
  watch.check();
  assert.deepEqual(
    notices().map((n) => [n.kind, n.alerts.length]),
    [['silent', 0]],
  );
});

test('quiet hours: a serious alert open sends the notice at once', () => {
  const { clock, watch, notices, phLow } = rig();
  clock.now = at('23:00');
  watch.read();
  phLow();
  clock.now = at('23:30');
  watch.check();
  assert.deepEqual(
    notices().map((n) => [n.kind, n.alerts.map((a) => a.key)]),
    [['silent', ['probe:ph:below']]],
  );
});

test('during the outage a new serious alert gets its own notice at once, a minor one none', () => {
  const { clock, watch, notices, alerts, agentOff } = rig();
  watch.read();
  clock.now += NERV_SILENT_MS;
  watch.check();
  clock.now += MIN;
  agentOff();
  watch.check();
  assert.equal(notices().length, 1);
  clock.now = at('23:15');
  alerts.raise({ key: 'feed:pot-1', roomId: 'grow-1', potId: 'pot-1', level: 'bad', message: 'Feed stopped.' });
  // Raised: the watch hears it on the bus, without waiting for its next check.
  assert.deepEqual(
    notices().map((n) => [n.kind, n.alerts.map((a) => a.key)]),
    [
      ['silent', []],
      ['alert', ['feed:pot-1']],
    ],
  );
  clock.now += MIN;
  watch.check();
  assert.equal(notices().length, 2, 'one notice per serious episode');
});

test('reads return: one notice; none when the owner was never told', () => {
  const { clock, watch, notices } = rig();
  watch.read();
  const read = clock.now;
  clock.now += NERV_SILENT_MS;
  watch.check();
  clock.now += MIN;
  watch.read();
  watch.read();
  assert.deepEqual(
    notices().map((n) => [n.kind, n.lastReadAt]),
    [
      ['silent', read],
      ['back', read],
    ],
  );
  assert.equal(watch.view().silent, false);
  // A night outage with nothing serious, over before 07:00: nobody was told, so nothing to take back.
  clock.now = at('23:00');
  watch.read();
  clock.now = at('23:45');
  watch.check();
  watch.read();
  assert.equal(notices().length, 2);
});

test('an alert NERV has not read is never dropped', () => {
  const { clock, watch, alerts, phLow } = rig();
  watch.read();
  phLow();
  clock.now += 10 * NERV_SILENT_MS;
  watch.check();
  assert.deepEqual(
    alerts.list().map((a: Alert) => a.key),
    ['probe:ph:below'],
  );
});

test('the last read and the notices outlive a hub restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grover-nerv-watch-'));
  try {
    const db = join(dir, 'hub.db');
    const first = rig(db);
    first.watch.read();
    const read = first.clock.now;
    first.clock.now += NERV_SILENT_MS;
    first.watch.check();
    first.watch.stop();
    first.store.db.close();
    const second = rig(db, false);
    second.clock.now = read + NERV_SILENT_MS + 5 * MIN;
    second.watch.check();
    assert.equal(second.notices().length, 1, 'not told twice after a restart');
    assert.deepEqual(second.watch.view(), { lastReadAt: read, silent: true });
    second.watch.stop();
    second.store.db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serious at night follows the grover table in SOLUTION.md', () => {
  const a = (key: string, level: 'warn' | 'bad', probeKind?: string): Alert =>
    ({
      key,
      level,
      roomId: 'r',
      potId: null,
      message: 'm',
      since: 1,
      ...(probeKind ? { context: { probeKind } } : {}),
    }) as Alert;
  assert.equal(seriousAtNight(a('probe:p:below', 'warn', 'ph')), true);
  assert.equal(seriousAtNight(a('probe:p:above', 'warn', 'ec')), true);
  assert.equal(seriousAtNight(a('feed:pot-1', 'bad')), true);
  assert.equal(seriousAtNight(a('timer:fan', 'warn')), true);
  assert.equal(seriousAtNight(a('stuck:fan', 'bad')), true, 'an output left on (B-047)');
  assert.equal(seriousAtNight(a('probe:p:below', 'warn', 'air_temperature')), false);
  assert.equal(seriousAtNight(a('probe:p:below', 'warn', 'water_temperature')), false);
  assert.equal(seriousAtNight(a('probe:p:below', 'warn', 'water_level')), false);
  assert.equal(seriousAtNight(a('feed:pot-1', 'warn')), false);
  assert.equal(seriousAtNight(a('agent:pi-1', 'bad')), false);
  assert.equal(seriousAtNight(a('probe:p:below', 'warn')), true, 'a probe whose kind cannot be read');
  assert.equal(seriousAtNight(a('other:x', 'warn')), true, 'any other shape');
});
