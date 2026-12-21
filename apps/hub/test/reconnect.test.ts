import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { after, before, test } from 'node:test';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { CommandTimeout } from '../src/agents.ts';

let hub: RunningHub;
let agent: Agent;
const dir = mkdtempSync(join(tmpdir(), 'grover-reconnect-'));

async function until(check: () => boolean, what: string, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

before(async () => {
  hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 300,
    }),
  );
  seedDemo(hub.store, 'pi-1');
  const token = hub.store.issueAgentToken('pi-1');
  agent = new Agent(
    {
      agentId: 'pi-1',
      token,
      hubUrl: `mqtt://127.0.0.1:${hub.mqttPort}`,
      stateDir: join(dir, 'agent'),
      drivers: 'mock',
      version: 'test',
    },
    new MockDrivers(),
  );
  await agent.start();
  await until(() => hub.agents.view('pi-1').configCurrent, 'agent online with current config', 5000);
});

after(async () => {
  await agent.stop();
  await hub.close();
});

// B-039: the agent is subscribed at QoS 1 with a persistent session. A command the hub gave up on (its timeout told the
// user it failed) must not run when the agent reconnects later.
test('a command the hub timed out on does not run when the agent reconnects (B-039)', async () => {
  const stream = (agent as unknown as { client: { stream: Duplex } }).client.stream;
  // The agent drops off without a close: the broker still counts it online, so the hub sends the command.
  stream.pause();
  assert.ok(hub.agents.isOnline('pi-1'));
  await assert.rejects(
    hub.agents.command('pi-1', { kind: 'run', actuatorId: 'pump-grow', durationMs: 200, source: 'manual' }),
    CommandTimeout,
  );

  // Now the connection breaks for good, and the agent reconnects (its client retries every 5 s).
  stream.destroy();
  await until(() => !agent.state.connected, 'the agent to see the drop', 2000);
  // The broker may drop the first reconnect while it redelivers the queue ("no such packet"), so allow a second try.
  await until(() => agent.state.connected, 'the agent to reconnect', 16_000);

  // Give a redelivered command time to run, then look for it.
  await new Promise((r) => setTimeout(r, 1500));
  assert.deepEqual(
    hub.store.actuations(0, 'pump-grow'),
    [],
    'the pump ran for a command the hub had reported as failed',
  );
});
