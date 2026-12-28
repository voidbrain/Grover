import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { AgentView, CommandAck } from '@grover/contracts';
import { Alerts } from '../src/alerts.ts';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { Feeder } from '../src/feeder.ts';
import { startHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

/**
 * Pins the alert contract NERV reads (docs/DESIGN.md, "Alert contract"): the shape, the key grammar per condition
 * and the meaning of `warn` and `bad`, and the probe kind in `context` (F-008-T06). A change here changes what NERV
 * classifies and delivers: the PR names nerv:F-122 (and coordinator:F-018, the `alerts/1` mapping).
 */

const FIELDS = ['key', 'level', 'message', 'potId', 'roomId', 'since'];
const KEY =
  /^(probe:[a-z0-9][a-z0-9_-]*:(below|above)|feed:[a-z0-9][a-z0-9_-]*|agent:[a-z0-9][a-z0-9_-]*|timer:[a-z0-9][a-z0-9_-]*|stuck:[a-z0-9][a-z0-9_-]*)$/;

const ok = (): Promise<CommandAck> =>
  Promise.resolve({ id: 'x', ok: true, error: null, value: null, at: Date.now(), calibratedAt: null });

function agentView(
  isOnline: boolean,
  feed: string | null = null,
  seen = Date.now() + 1,
  stuck: string[] = [],
): AgentView {
  return {
    agentId: 'pi-1',
    roomId: 'grow-1',
    online: isOnline,
    lastSeen: seen,
    configCurrent: true,
    status: {
      state: isOnline ? 'online' : 'offline',
      protocol: 2,
      version: 't',
      configHash: null,
      mode: 'normal',
      active: stuck,
      stuck,
      feed,
      queued: 0,
      at: seen,
    },
  } as AgentView;
}

function rig(online = true) {
  const store = new Store(openDb(':memory:'));
  seedDemo(store, 'pi-1');
  for (const p of ['pot-1-level', 'pot-1-ec', 'pot-1-ph', 'pot-2-level', 'ec', 'ph'])
    store.addReading({ probeId: p, value: p.includes('level') ? 20 : p.includes('ec') ? 1.0 : 6.2, at: Date.now() });
  const bus = new Bus();
  const alerts = new Alerts(store, bus);
  const agents = { isOnline: () => online, command: ok };
  const feeder = new Feeder(store, bus, agents as never, alerts, { mixMs: 600_000, freshMs: 3_600_000 });
  const agentEvent = (isOnline: boolean) => bus.emit({ type: 'agent', agent: agentView(isOnline) });
  const reading = (probeId: string, value: number) => {
    const r = { probeId, value, at: Date.now() + 5 };
    store.addReading(r);
    bus.emit({ type: 'reading', reading: r });
  };
  return { store, alerts, feeder, agentEvent, reading, bus };
}

/** Exactly these fields, and `context` on a probe alert only (F-008-T06). */
function assertShape(a: { key: string }): void {
  const probe = a.key.startsWith('probe:');
  assert.deepEqual(Object.keys(a).sort(), probe ? [...FIELDS, 'context'].sort() : FIELDS, 'an alert has these fields');
}

test('a probe out of range: key probe:<id>:below|above, level warn, room and pot of the probe, since in ms, context.probeKind', () => {
  const { store, alerts, reading } = rig();
  reading('tank-grow', 2.9);
  reading('air-temp', 40);
  const list = alerts.list();
  assert.deepEqual(list.map((a) => a.key).sort(), ['probe:air-temp:above', 'probe:tank-grow:below']);
  for (const a of list) {
    assertShape(a);
    assert.match(a.key, KEY);
    assert.equal(a.level, 'warn');
    assert.ok(Number.isInteger(a.since) && a.since > 0);
    assert.ok(a.message.length > 0);
    const probe = store.getProbe(a.key.split(':')[1]!);
    assert.equal(a.roomId, probe.roomId);
    assert.equal(a.potId, probe.potId);
    assert.deepEqual(a.context, { probeKind: probe.kind }, 'the kind grover_overview names');
  }
});

test('an agent offline: key agent:<id>, level bad, no pot; back online clears it', () => {
  const { alerts, agentEvent } = rig();
  agentEvent(false);
  const [a, ...rest] = alerts.list();
  assert.equal(rest.length, 0);
  assertShape(a!);
  assert.equal(a!.key, 'agent:pi-1');
  assert.equal(a!.level, 'bad');
  assert.equal(a!.potId, null);
  assert.equal(a!.roomId, 'grow-1');
  agentEvent(true);
  assert.deepEqual(alerts.list(), []);
});

test('an output that failed to switch off: key stuck:<actuator>, level bad, named, until the agent says it is off', () => {
  const { store, alerts, bus } = rig();
  const status = (isOnline: boolean, stuck: string[]) =>
    bus.emit({ type: 'agent', agent: agentView(isOnline, null, Date.now(), stuck) });
  status(true, ['fan']);
  const [a, ...rest] = alerts.list();
  assert.equal(rest.length, 0);
  assertShape(a!);
  assert.match(a!.key, KEY);
  assert.equal(a!.key, 'stuck:fan');
  assert.equal(a!.level, 'bad');
  assert.equal(a!.roomId, 'grow-1');
  assert.equal(a!.potId, null);
  assert.ok(a!.message.startsWith(`${store.getActuator('fan').name} failed to switch off`), a!.message);
  // An agent that went away says nothing about the output: the alert stays.
  status(false, []);
  assert.ok(alerts.list().some((x) => x.key === 'stuck:fan'));
  status(true, ['fan', 'light']);
  assert.deepEqual(
    alerts
      .list()
      .map((x) => x.key)
      .sort(),
    ['stuck:fan', 'stuck:light'],
  );
  assert.equal(alerts.list().find((x) => x.key === 'stuck:fan')!.since, a!.since, 'the same episode');
  status(true, ['light']);
  assert.deepEqual(
    alerts.list().map((x) => x.key),
    ['stuck:light'],
  );
  status(true, []);
  assert.deepEqual(alerts.list(), []);
});

test('an automatic feed refused: key feed:<pot>, level warn; a manual refusal raises nothing', async () => {
  const { alerts, feeder } = rig(false);
  await feeder.feed('pot-1', 'manual');
  assert.deepEqual(alerts.list(), []);
  await feeder.feed('pot-1', 'auto');
  const [a, ...rest] = alerts.list();
  assert.equal(rest.length, 0);
  assertShape(a!);
  assert.equal(a!.key, 'feed:pot-1');
  assert.equal(a!.level, 'warn');
  assert.equal(a!.potId, 'pot-1');
  assert.equal(a!.roomId, 'grow-1');
});

test('a feed stopped partway: feed:<pot> is bad, rising from warn keeps the episode (same since); a finished feed clears it', async () => {
  const { alerts, feeder, bus } = rig(false);
  await feeder.feed('pot-1', 'auto');
  const warned = alerts.list()[0]!;
  assert.equal(warned.level, 'warn');
  // The feed stops partway: the same key rises to bad.
  const stopped = {
    feedId: 'f-1',
    roomId: 'grow-1',
    potId: 'pot-1',
    source: 'auto' as const,
    state: 'aborted' as const,
    message: 'pump stalled',
    requestedAt: 1,
    finishedAt: 2,
    batchLiters: 2,
    ml: null,
    ecBefore: null,
    phBefore: null,
    ecAfter: null,
    phAfter: null,
    potLitersBefore: null,
    expectedEc: null,
    expectedPh: null,
  };
  bus.emit({ type: 'feed', feed: stopped });
  const [a, ...rest] = alerts.list();
  assert.equal(rest.length, 0, 'one alert per key');
  assert.equal(a!.key, 'feed:pot-1');
  assert.equal(a!.level, 'bad');
  assert.equal(a!.since, warned.since, 'the episode (key, since) is the same');
  bus.emit({ type: 'feed', feed: { ...stopped, state: 'done' } });
  assert.deepEqual(alerts.list(), []);
});

test('a raised key is stable and an episode is (key, since): re-raising keeps since, a clear then raise starts a new one', () => {
  const { alerts, reading } = rig();
  reading('tank-grow', 2.9);
  const first = alerts.list()[0]!;
  reading('tank-grow', 2.8);
  assert.equal(alerts.list()[0]!.since, first.since);
  reading('tank-grow', 9);
  assert.deepEqual(alerts.list(), []);
  reading('tank-grow', 2.9);
  assert.equal(alerts.list()[0]!.key, first.key);
  assert.ok(alerts.list()[0]!.since >= first.since);
});

test('grover_alerts over MCP answers the contract fixture NERV tests against (docs/contracts/grover-alerts.json)', async () => {
  const hub = await startHub(loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, timezone: 'UTC' }));
  const auth = { authorization: `Bearer ${hub.store.issueApiToken('nerv', 'read')}` };
  try {
    seedDemo(hub.store, 'pi-1');
    const reading = (probeId: string, value: number) => {
      const r = { probeId, value, at: Date.now() + 5 };
      hub.store.addReading(r);
      hub.bus.emit({ type: 'reading', reading: r });
    };
    reading('tank-grow', 2.9);
    reading('air-temp', 40);
    hub.bus.emit({ type: 'agent', agent: agentView(false) });
    const rpc = async (method: string, params: unknown, id: number) => {
      const res = await fetch(`http://127.0.0.1:${hub.httpPort}/mcp`, {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      });
      return (await res.json()) as { result: { content: { text: string }[] } };
    };
    const answer = JSON.parse(
      (await rpc('tools/call', { name: 'grover_alerts', arguments: {} }, 1)).result.content[0]!.text,
    );
    const fixture = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../../docs/contracts/grover-alerts.json'), 'utf8'),
    );
    // `since` is the hub's clock: the fixture keeps one invented instant; the order is by key, since they tie here.
    const norm = (list: { key: string; since: number }[]) =>
      list.map((a) => ({ ...a, since: 1765700000000 })).sort((a, b) => a.key.localeCompare(b.key));
    assert.deepEqual(norm(answer), norm(fixture.answer));
    // Each read is NERV's heartbeat (F-008-T05); the client's own reads of /api/alerts are not.
    assert.equal(hub.nerv.view().lastReadAt !== null, true);
    hub.store.setNervLastRead(1);
    await fetch(`http://127.0.0.1:${hub.httpPort}/api/alerts`, { headers: auth });
    assert.equal(hub.store.nervLastRead(), 1);
    const snapshot = (await (
      await fetch(`http://127.0.0.1:${hub.httpPort}/api/snapshot`, { headers: auth })
    ).json()) as { nerv: unknown };
    assert.deepEqual(snapshot.nerv, { lastReadAt: 1, silent: true });
    const overview = JSON.parse(
      (await rpc('tools/call', { name: 'grover_overview', arguments: {} }, 2)).result.content[0]!.text,
    );
    const kinds = new Map(
      overview.flatMap((r: { probes: { id: string; kind: string }[] }) => r.probes.map((p) => [p.id, p.kind])),
    );
    for (const a of answer as { key: string; context?: { probeKind: string } }[]) {
      if (a.key.startsWith('probe:')) assert.equal(a.context?.probeKind, kinds.get(a.key.split(':')[1]), a.key);
      else assert.equal(a.context, undefined, a.key);
    }
  } finally {
    await hub.close();
  }
});

test('an agent that had the output before does not clear the alert of the deleted agent that reported it (B-054)', () => {
  const { store, alerts, bus } = rig();
  const status = (agentId: string, roomId: string | null, stuck: string[]) =>
    bus.emit({ type: 'agent', agent: { ...agentView(true, null, Date.now(), stuck), agentId, roomId } });
  for (const id of ['pi-1', 'pi-2']) store.issueAgentToken(id);
  store.putRoom({ ...store.getRoom('grow-1'), agentId: 'pi-2' });
  status('pi-2', 'grow-1', ['fan']);
  store.deleteEntity('actuators', 'fan');
  store.deleteAgent('pi-2');
  alerts.findLeftOver();
  status('pi-1', null, []);
  assert.equal(alerts.forClient()[0]?.text?.code, 'alert.stuckGone');
  assert.equal(alerts.dismissStuck('fan'), true);
  assert.deepEqual(alerts.list(), []);
});

/** `fan` failed to switch off on pi-1, as an alert from before B-054 has it: without the agent. */
function stuckRig() {
  const { store, alerts, bus } = rig();
  store.issueAgentToken('pi-1');
  alerts.raise({
    key: 'stuck:fan',
    roomId: 'grow-1',
    potId: null,
    level: 'bad',
    message: 'Fan failed to switch off and may still be on.',
    text: { code: 'alert.stuckOn', params: { actuator: 'Fan' } },
  });
  const status = (agentId: string, stuck: string[], roomId: string | null = null) =>
    bus.emit({ type: 'agent', agent: { ...agentView(true, null, Date.now(), stuck), agentId, roomId } });
  const code = () => alerts.forClient().find((a) => a.key === 'stuck:fan')?.text?.code;
  return { store, alerts, bus, status, code };
}

test('an alert from before the update still waits for its agent once only the output is deleted (review of B-054)', () => {
  const { store, alerts, status, code } = stuckRig();
  store.deleteEntity('actuators', 'fan');
  alerts.findLeftOver();
  assert.equal(code(), 'alert.stuckOn');
  assert.equal(alerts.dismissStuck('fan'), false, 'its agent can still tell');
  status('pi-1', []);
  assert.deepEqual(alerts.list(), []);
});

test('an output and agent deleted before the update: the start finds the alert and the owner can end it (review of B-054)', () => {
  const { store, bus, alerts } = stuckRig();
  store.deleteEntity('actuators', 'fan');
  store.deleteAgent('pi-1');
  const since = alerts.list()[0]!.since;
  const next = new Alerts(store, bus);
  next.watch({ view: (id: string) => ({ ...agentView(false), agentId: id }), setAgentWatcher: () => {} } as never);
  assert.equal(next.forClient()[0]?.text?.code, 'alert.stuckGone');
  assert.equal(next.list()[0]!.since, since, 'the same episode');
  assert.equal(next.dismissStuck('fan'), true);
});

test('neither a new agent nor a new output under the old id ends the alert by itself (review of B-054)', () => {
  const { store, alerts, status, code } = stuckRig();
  const fan = store.getActuator('fan');
  const room = store.getRoom('grow-1');
  status('pi-1', ['fan'], 'grow-1');
  store.deleteEntity('actuators', 'fan');
  store.deleteAgent('pi-1');
  alerts.findLeftOver();
  assert.equal(code(), 'alert.stuckGone');

  store.issueAgentToken('pi-1'); // a new card in the same Pi knows nothing of the old output
  status('pi-1', []);
  assert.equal(code(), 'alert.stuckGone');

  store.putRoom({ ...room, agentId: 'pi-1' });
  store.putActuator(fan);
  status('pi-1', [], 'grow-1');
  assert.equal(code(), 'alert.stuckGone');

  // The output fails again under its new agent: that agent answers for it from now on.
  status('pi-1', ['fan'], 'grow-1');
  assert.equal(code(), 'alert.stuckOn');
  assert.equal(alerts.dismissStuck('fan'), false);
  status('pi-1', [], 'grow-1');
  assert.deepEqual(alerts.list(), []);
});

test('an output another agent still lists as stuck cannot be dismissed (review of B-054)', () => {
  const { store, alerts, code } = stuckRig();
  store.issueAgentToken('pi-2');
  store.recordAgentStatus('pi-2', agentView(true, null, Date.now(), ['fan']).status!);
  store.deleteEntity('actuators', 'fan');
  store.deleteAgent('pi-1');
  alerts.findLeftOver();
  assert.equal(code(), 'alert.stuckOn');
  assert.equal(alerts.dismissStuck('fan'), false);
});

test('an output that would not switch off is named after it was removed, and by an agent without a tent (B-047, B-048)', () => {
  const { store, alerts, bus } = rig();
  const status = (roomId: string | null, stuck: string[]) =>
    bus.emit({ type: 'agent', agent: { ...agentView(true, null, Date.now(), stuck), roomId } });
  const keys = () => alerts.list().filter((a) => a.key.startsWith('stuck:'));
  store.deleteEntity('actuators', 'fan');
  status('grow-1', ['fan']);
  assert.match(keys()[0]!.message, /^fan failed to switch off/);
  status('grow-1', []);
  assert.deepEqual(keys(), []);

  status('grow-1', ['light']);
  store.putRoom({ ...store.getRoom('grow-1'), agentId: null });
  status(null, ['light']);
  assert.equal(keys()[0]!.roomId, 'grow-1');
  status(null, []);
  assert.deepEqual(keys(), []);
});
