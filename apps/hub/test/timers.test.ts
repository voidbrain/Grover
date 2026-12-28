import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { TIMER_PROTOCOL } from '@grover/contracts';
import { AgentLink, AgentOffline } from '../src/agents.ts';
import { Alerts } from '../src/alerts.ts';
import { Commands, Refused } from '../src/commands.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';
import { Timers } from '../src/timers.ts';

// F-028-T02: the hub's timed switches, with a fake clock and a fake agent. The demo fan has a window 06:00–00:00.

const MIN = 60_000;

function rig(dbPath = ':memory:', seed = true) {
  const store = new Store(openDb(dbPath));
  if (seed) seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  const sent: { actuatorId: string; on: boolean; source: string }[] = [];
  const agent = { online: true, stuck: [] as string[] };
  const agents = {
    publishConfig: () => {},
    buildConfig: () => null,
    isOnline: () => agent.online,
    heldBy: () => null,
    mayStillDrive: () => [],
    command: async (_id: string, body: { actuatorId: string; on: boolean; source: string }) => {
      if (!agent.online) throw new AgentOffline('agent pi-1 is offline');
      sent.push({ actuatorId: body.actuatorId, on: body.on, source: body.source });
      const failed = !body.on && agent.stuck.includes(body.actuatorId);
      return {
        id: 'c',
        ok: !failed,
        error: failed ? `${body.actuatorId} failed to switch off` : null,
        value: null,
        at: clock.now,
        calibratedAt: null,
        stuck: failed ? [body.actuatorId] : [],
      };
    },
  };
  const bus = new Bus();
  const alerts = new Alerts(store, bus, () => clock.now);
  const commands = new Commands(store, agents as never, bus, () => clock.now);
  const timers = new Timers(store, commands, alerts, {
    timezone: 'UTC',
    schedules: (roomId) => store.roomSchedules(roomId),
    now: () => clock.now,
  });
  const advance = (minutes: number) => (clock.now += minutes * MIN);
  /** The fan without its window, on before the timer. */
  const unscheduledFanOn = () => {
    const fanDay = store.listSchedules().find((s) => s.id === 'fan-day')!;
    store.putSchedule({ ...fanDay, enabled: false });
    store.addActuation({
      actuatorId: 'fan',
      state: 'on',
      at: clock.now - MIN,
      ranMs: null,
      source: 'manual',
      commandId: null,
    });
  };
  return { store, clock, sent, agent, alerts, commands, timers, advance, unscheduledFanOn };
}

test('a timed switch reverts on time, with no one asking (NERV absent)', async () => {
  const r = rig();
  r.unscheduledFanOn();
  await r.commands.switch('fan', false, 'mcp', 120);
  assert.deepEqual(r.sent, [{ actuatorId: 'fan', on: false, source: 'mcp' }]);
  r.advance(119);
  await r.timers.check();
  assert.equal(r.sent.length, 1, 'not before it is due');
  r.advance(1);
  await r.timers.check();
  assert.deepEqual(r.sent[1], { actuatorId: 'fan', on: true, source: 'timer' }, 'back to its state before');
  assert.deepEqual(r.store.openTimers(), []);
  assert.equal(r.store.getTimer(1).outcome, 'reverted: on');
});

test('the revert follows what the schedule says at that moment', async () => {
  const r = rig();
  // 10:00, inside the fan's window: off for two hours, back on at 12:00 because the window still holds.
  await r.commands.switch('fan', false, 'mcp', 120);
  r.advance(120);
  await r.timers.check();
  assert.deepEqual(r.sent.at(-1), { actuatorId: 'fan', on: true, source: 'timer' });
  // 23:30: on for an hour; at 00:30 the window is over, so it goes off (not back to what it was).
  r.advance(11 * 60 + 30);
  await r.commands.switch('fan', true, 'mcp', 60);
  r.advance(60);
  await r.timers.check();
  assert.deepEqual(r.sent.at(-1), { actuatorId: 'fan', on: false, source: 'timer' });
});

test('a revert that fell due while the hub was down runs at the first check after a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'grover-timers-'));
  try {
    const before = rig(join(dir, 'hub.sqlite'));
    before.unscheduledFanOn();
    await before.commands.switch('fan', false, 'manual', 30);
    before.store.db.close();
    const after = rig(join(dir, 'hub.sqlite'), false);
    after.clock.now = before.clock.now + 3 * 60 * MIN;
    after.timers.start();
    await after.timers.check();
    after.timers.stop();
    assert.deepEqual(after.sent, [{ actuatorId: 'fan', on: true, source: 'timer' }]);
    assert.deepEqual(after.store.openTimers(), []);
    after.store.db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a later switch cancels the timer; a new timed switch replaces it', async () => {
  const r = rig();
  r.unscheduledFanOn();
  await r.commands.switch('fan', false, 'mcp', 120);
  await r.commands.switch('fan', false, 'mcp', 30);
  const open = r.store.openTimers();
  assert.equal(open.length, 1);
  assert.equal(open[0]!.beforeOn, true, 'the replacing timer reverts to the state before the first');
  assert.equal(r.store.getTimer(1).outcome, 'replaced by a new timer');
  await r.commands.switch('fan', true, 'manual');
  assert.deepEqual(r.store.openTimers(), []);
  assert.equal(r.store.getTimer(2).outcome, 'cancelled: switched on (manual)');
  r.advance(180);
  await r.timers.check();
  assert.equal(r.sent.filter((s) => s.source === 'timer').length, 0, 'a cancelled timer reverts nothing');
});

test('Stop all and a mode change cancel the timers of the room', async () => {
  const r = rig();
  await r.commands.switch('fan', false, 'mcp', 60);
  await r.commands.stopAll('grow-1', 'manual');
  assert.equal(r.store.getTimer(1).outcome, 'cancelled: Stop all');
  await r.commands.switch('light', false, 'mcp', 60);
  r.commands.setMode('grow-1', 'normal');
  assert.equal(r.store.openTimers().length, 1, 'the same mode changes nothing');
  r.commands.setMode('grow-1', 'silent');
  assert.equal(r.store.getTimer(2).outcome, 'cancelled: mode changed to silent');
  r.advance(120);
  await r.timers.check();
  assert.equal(r.sent.filter((s) => s.source === 'timer').length, 0);
});

test('an agent offline at revert time is retried every minute, with an alert until the revert lands', async () => {
  const r = rig();
  r.unscheduledFanOn();
  await r.commands.switch('fan', false, 'mcp', 60);
  r.advance(60);
  r.agent.online = false;
  await r.timers.check();
  r.advance(1);
  await r.timers.check();
  const [timer] = r.store.openTimers();
  assert.equal(timer!.failures, 2, 'still open, never dropped');
  const alert = r.alerts.list().find((a) => a.key === 'timer:fan');
  assert.equal(alert?.level, 'warn');
  assert.match(alert!.message, /Fan should have switched on at 11:00/);
  r.agent.online = true;
  r.advance(1);
  await r.timers.check();
  assert.deepEqual(r.sent.at(-1), { actuatorId: 'fan', on: true, source: 'timer' });
  assert.equal(
    r.alerts.list().find((a) => a.key === 'timer:fan'),
    undefined,
    'cleared once it landed',
  );
  assert.deepEqual(r.store.openTimers(), []);
});

// B-047: a revert whose switch-off failed on the agent closed the timer.
test('a revert that leaves the output on keeps the timer open and is retried until it is off', async () => {
  const r = rig();
  const fanDay = r.store.listSchedules().find((s) => s.id === 'fan-day')!;
  r.store.putSchedule({ ...fanDay, enabled: false });
  await r.commands.switch('fan', true, 'mcp', 60);
  r.advance(60);
  r.agent.stuck = ['fan'];
  await r.timers.check();
  assert.equal(r.store.openTimers().length, 1, 'still open');
  assert.equal(r.store.openTimers()[0]!.failures, 1);
  r.agent.stuck = [];
  r.advance(1);
  await r.timers.check();
  assert.deepEqual(r.sent.at(-1), { actuatorId: 'fan', on: false, source: 'timer' });
  assert.equal(r.store.getTimer(1).outcome, 'reverted: off');
});

test('a timed switch-off that leaves the output on is answered as failed, and its timer still reverts it', async () => {
  const r = rig();
  r.unscheduledFanOn();
  r.agent.stuck = ['fan'];
  const res = await r.commands.switch('fan', false, 'mcp', 60);
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /fan failed to switch off/);
  assert.equal(r.store.openTimers().length, 1, 'the agent keeps switching it off, so the timer must bring it back');
  r.agent.stuck = [];
  r.advance(60);
  await r.timers.check();
  assert.deepEqual(r.sent.at(-1), { actuatorId: 'fan', on: true, source: 'timer' });
});

test('a revert the mode refuses closes the timer with the reason', async () => {
  const r = rig();
  r.unscheduledFanOn();
  await r.commands.switch('fan', false, 'mcp', 60);
  // Set behind the commands' back, as a restored backup could: the revert to on is refused.
  r.store.putRoom({ ...r.store.getRoom('grow-1'), mode: 'off' });
  r.advance(60);
  await r.timers.check();
  assert.deepEqual(r.store.openTimers(), []);
  assert.equal(r.store.getTimer(1).outcome, 'not reverted: room is off');
});

// F-032-T01: the config carries the open timers (protocol 7), republished whenever one opens or closes, and before
// the command that closes one. The real AgentLink, a fake broker and a fake command path.
function configRig() {
  const store = new Store(openDb(':memory:'));
  seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  const bus = new Bus();
  const link = new AgentLink(store, bus, { timezone: 'UTC', commandTimeoutMs: 1000 });
  const log: string[] = [];
  const published: { timers: { actuatorId: string; on: boolean; until: number }[]; schedules: unknown[] }[] = [];
  // A fake broker: the agent acks every command at once. Commands go through the link's real ordering.
  const inner = link as unknown as {
    broker: unknown;
    online: Set<string>;
    handle(agentId: string, topic: string, payload: string): void;
  };
  inner.online.add('pi-1');
  inner.broker = {
    publish: (p: { topic: string; payload: Buffer }, done: () => void) => {
      const body = JSON.parse(p.payload.toString());
      if (p.topic.endsWith('/config')) {
        log.push('config');
        published.push(body);
      } else {
        log.push('command');
        const ack = { id: body.id, ok: true, error: null, value: null, at: clock.now, calibratedAt: null };
        queueMicrotask(() => inner.handle('pi-1', 'grover/agents/pi-1/acks', JSON.stringify(ack)));
      }
      setImmediate(done); // aedes answers later, as a retained publish does
    },
  };
  const alerts = new Alerts(store, bus, () => clock.now);
  const commands = new Commands(store, link, bus, () => clock.now);
  const timers = new Timers(store, commands, alerts, {
    timezone: 'UTC',
    schedules: (roomId) => store.roomSchedules(roomId),
    now: () => clock.now,
  });
  const sent = () => published.at(-1)!.timers;
  // Configs reach the fake broker a step later (queued behind what was sent before).
  const settle = () => new Promise((res) => setImmediate(res));
  return { store, clock, log, published, commands, timers, sent, settle };
}

test('the config carries an open timer with its due time, and drops it once the timer is closed', async () => {
  const r = configRig();
  r.commands.setMode('grow-1', 'normal'); // publishes the plain config
  await r.settle();
  const schedules = r.published.at(-1)!.schedules.length;
  await r.commands.switch('fan', false, 'mcp', 120);
  assert.deepEqual(r.sent(), [{ actuatorId: 'fan', on: false, until: r.clock.now + 120 * MIN }]);
  assert.equal(r.published.at(-1)!.schedules.length, schedules, 'every schedule is still sent');
  assert.deepEqual(r.log.slice(-2), ['config', 'command'], 'the agent hears of the timer before the switch');
  r.clock.now += 120 * MIN;
  await r.timers.check();
  await r.settle();
  assert.deepEqual(r.sent(), [], 'gone once reverted');
  assert.equal(r.store.getTimer(1).outcome, 'reverted: on');
});

test('Stop all, a mode change and a later switch drop the timer from the config before they act', async () => {
  const r = configRig();
  r.commands.setMode('grow-1', 'normal');
  await r.settle();
  await r.commands.switch('fan', false, 'mcp', 120);
  await r.commands.switch('fan', true, 'manual');
  assert.deepEqual(r.sent(), [], 'a later switch cancels the timer');
  assert.deepEqual(r.log.slice(-2), ['config', 'command'], 'the config comes before the manual switch');
  await r.commands.switch('fan', false, 'mcp', 120);
  await r.commands.stopAll('grow-1', 'manual');
  assert.deepEqual(r.sent(), [], 'Stop all cancels it');
  assert.deepEqual(r.log.slice(-2), ['config', 'command']);
  await r.commands.switch('fan', false, 'mcp', 120);
  r.commands.setMode('grow-1', 'silent');
  await r.settle();
  assert.deepEqual(r.sent(), [], 'a mode change cancels it');
});

test('a timed switch is refused while the agent runs a protocol older than the timer one, with what to do', async () => {
  const r = configRig();
  r.store.issueAgentToken('pi-1'); // the agent's row, where its status is kept
  const status = (protocol: number) =>
    r.store.recordAgentStatus('pi-1', {
      state: 'online',
      protocol,
      version: 't',
      configHash: null,
      mode: 'normal',
      active: [],
      feed: null,
      queued: 0,
      at: r.clock.now,
    });
  status(TIMER_PROTOCOL - 1);
  await assert.rejects(r.commands.switch('fan', false, 'mcp', 120), (e: Error) => {
    assert.ok(e instanceof Refused);
    assert.match(e.message, /too old for a timed switch.*update it/);
    return true;
  });
  assert.equal(r.store.openTimers().length, 0, 'no timer recorded');
  await r.commands.switch('fan', false, 'manual');
  assert.equal(r.log.at(-1), 'command', 'a plain switch still goes through');
  status(TIMER_PROTOCOL);
  await r.commands.switch('fan', false, 'mcp', 120);
  assert.equal(r.store.openTimers().length, 1);
});

test('a pump never takes a duration, and a timer lasts 1 minute to 24 hours', async () => {
  const r = rig();
  await assert.rejects(
    r.commands.switch('pot-1-transfer', false, 'mcp', 10),
    (e) => e instanceof Refused && /pump/.test(e.message),
  );
  await assert.rejects(r.commands.switch('fan', false, 'mcp', 1441), /at most 24 hours/);
  await assert.rejects(r.commands.switch('fan', false, 'mcp', 0), /at least 1/);
  await assert.rejects(r.commands.switch('fan', false, 'mcp', 1.5), /whole number/);
  assert.deepEqual(r.sent, []);
  assert.deepEqual(r.store.openTimers(), []);
  await r.commands.switch('fan', false, 'mcp', 1440);
  assert.equal(r.store.openTimers()[0]!.dueAt, r.clock.now + 1440 * MIN);
});

// Owner 2026-12-14 (F-032): "Dark wins (today): the light stays off but a command (not a timer) can still light up".
test('a timed switch-on is refused during dark; a direct command is not', async () => {
  const r = configRig();
  r.store.putSchedule({
    id: 'light-dark',
    name: 'Dark',
    enabled: true,
    target: { type: 'actuator', actuatorId: 'light' },
    rule: { kind: 'dark' },
  });
  await assert.rejects(r.commands.switch('light', true, 'mcp', 60), (e: Error) => {
    assert.ok(e instanceof Refused);
    assert.match(e.message, /dark/);
    return true;
  });
  assert.equal(r.store.openTimers().length, 0);
  assert.equal((await r.commands.switch('light', true, 'mcp')).ok, true, 'a direct command still lights it');
  assert.equal((await r.commands.switch('light', false, 'mcp', 60)).ok, true, 'a timed switch-off is fine');
});
