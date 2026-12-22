import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import type { LiveEvent } from '@grover/contracts';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// B-045: the database stops taking writes (a full or read-only SD card) while the hub runs. The hub stays up, Stop all
// works, nothing an agent reported is lost, and the owner sees one alert until writes work again.

let hub: RunningHub;
let agent: Agent;
let auth: Record<string, string>;
let live: LiveEvent[];
const escaped: unknown[] = [];
const onEscaped = (err: unknown) => void escaped.push(err);

beforeEach(async () => {
  escaped.length = 0;
  process.on('unhandledRejection', onEscaped);
  process.on('uncaughtException', onEscaped);
  const dir = mkdtempSync(join(tmpdir(), 'grover-db-error-'));
  hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 1000,
    }),
  );
  seedDemo(hub.store, 'pi-1');
  for (const s of hub.store.listSchedules()) hub.store.deleteEntity('schedules', s.id);
  auth = { authorization: `Bearer ${hub.store.issueApiToken('test', 'full')}`, 'content-type': 'application/json' };
  live = [];
  hub.bus.on((ev) => live.push(ev));
  agent = new Agent(
    {
      agentId: 'pi-1',
      token: hub.store.issueAgentToken('pi-1'),
      hubUrl: `mqtt://127.0.0.1:${hub.mqttPort}`,
      stateDir: join(dir, 'pi-1'),
      drivers: 'mock',
      version: 'test',
    },
    new MockDrivers(),
  );
  await agent.start();
  await until(() => hub.agents.view('pi-1').configCurrent, 'the agent runs its settings');
  await until(() => waiting() === 0, 'its first reports stored');
});

afterEach(async () => {
  writable(true);
  await agent.stop();
  await hub.close();
  process.off('unhandledRejection', onEscaped);
  process.off('uncaughtException', onEscaped);
});

async function until(check: () => boolean, what: string, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Reads go on, writes fail: "attempt to write a readonly database". */
const writable = (yes: boolean) => hub.store.db.exec(`PRAGMA query_only = ${yes ? 'OFF' : 'ON'}`);
/** Reports the agent still keeps because the hub has not confirmed them. */
const waiting = () => agent['outbox'].peek().length;
const post = (path: string, body: object = {}) =>
  fetch(`http://127.0.0.1:${hub.httpPort}${path}`, { method: 'POST', headers: auth, body: JSON.stringify(body) });
const announced = (cleared: boolean) =>
  live.filter((e) => e.type === 'alert' && e.alert.key === 'database' && e.cleared === cleared).length;
const stored = (state: string) =>
  hub.store.db.prepare("SELECT count(*) AS n FROM actuations WHERE actuator_id = 'fan' AND state = ?").get(state)!['n'];

test('the hub stays up, Stop all works, one alert shows, and no report is lost', async () => {
  // A timed switch: Stop all also has to end its timer, which is a write.
  assert.equal((await post('/api/actuators/fan/switch', { on: true, durationMinutes: 30 })).status, 200);
  await until(() => stored('on') === 1 && waiting() === 0, 'the fan on, stored');

  writable(false);
  assert.equal((await post('/api/rooms/grow-1/stop')).status, 200);
  assert.deepEqual(agent.state.active, []);
  for (let i = 0; i < 5; i++) agent['publishStatus']();
  await until(() => announced(false) > 0, 'the alert');
  await pause(500);
  assert.equal(hub.alerts.list().filter((a) => a.key === 'database').length, 1);
  assert.equal(announced(false), 1, 'one alert, not one per report');
  assert.ok(waiting() > 0, 'what was not stored is not confirmed');

  writable(true);
  await until(() => announced(true) === 1, 'the alert over');
  await until(() => stored('off') === 1 && waiting() === 0, 'the report stored after all');
  assert.equal(hub.alerts.list().filter((a) => a.key === 'database').length, 0);
  assert.deepEqual(hub.store.openTimers(), [], 'Stop all ended the timer');
  assert.deepEqual(escaped, []);
});

test('an agent that drops and connects meanwhile does not end the hub', async () => {
  writable(false);
  hub.agents.disconnect('pi-1');
  await until(() => !hub.agents.isOnline('pi-1'), 'gone');
  await until(() => hub.agents.isOnline('pi-1'), 'back');
  await pause(300);
  assert.deepEqual(escaped, []);
  assert.equal(announced(false), 1);
});
