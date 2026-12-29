import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Agent } from '../../agent/src/agent.ts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { loadConfig } from '../src/config.ts';
import { startHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';
import { speedUpRig } from './fast-rig.ts';

export async function until(check: () => boolean | Promise<boolean>, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail(`timed out waiting for ${what}`);
}

/** A hub with the demo rooms and its agent on mock drivers, joined over MQTT. An output in `failsOff` stays on when switched off. */
export async function startRig(dir: string, failsOff: ReadonlySet<string> = new Set()) {
  const hub = await startHub(
    loadConfig({
      dbPath: ':memory:',
      httpPort: 0,
      mqttPort: 0,
      clientDir: join(dir, 'no-client'),
      timezone: 'UTC',
      commandTimeoutMs: 3000,
    }),
  );
  seedDemo(hub.store, 'pi-1');
  speedUpRig(hub.store);
  const token = hub.store.issueAgentToken('pi-1');
  const base = `http://127.0.0.1:${hub.httpPort}`;
  const auth: Record<string, string> = { authorization: `Bearer ${hub.store.issueApiToken('test', 'full')}` };
  const drivers = new MockDrivers();
  const make = drivers.actuator.bind(drivers);
  drivers.actuator = async (a) => {
    const driver = await make(a);
    return {
      set: async (on) => {
        if (!on && failsOff.has(a.id)) throw new Error('i2c error');
        await driver.set(on);
      },
    };
  };
  const agent = new Agent(
    {
      agentId: 'pi-1',
      token,
      hubUrl: `mqtt://127.0.0.1:${hub.mqttPort}`,
      stateDir: join(dir, 'agent'),
      drivers: 'mock',
      version: 'test',
    },
    drivers,
  );
  await agent.start();
  await until(() => hub.agents.view('pi-1').configCurrent, 'agent online with current config');
  return { hub, agent, drivers, token, base, auth };
}
