import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { AgentConfig, PROTOCOL_VERSION } from '@grover/contracts';

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url));

/**
 * Runs the real main.ts with hardware drivers over a fake `pinctrl` that logs each call and is slow while it switches
 * on, so a stop or an error lands while the first tick has the light on or is switching it on. Returns the pin's levels.
 */
async function run(env: Record<string, string>, after: 'sigterm' | 'exit', hangs = false) {
  const dir = mkdtempSync(join(tmpdir(), 'grover-main-'));
  const bin = join(dir, 'bin');
  const state = join(dir, 'state');
  const log = join(dir, 'pinctrl.log');
  mkdirSync(bin);
  mkdirSync(state);
  writeFileSync(log, '');
  writeFileSync(
    join(bin, 'pinctrl'),
    `#!/bin/sh\necho "$@" >> '${log}'\ncase "$*" in *' 6 '*dh) sleep 7;; *dh) sleep 1;; esac\n`,
  );
  chmodSync(join(bin, 'pinctrl'), 0o755);
  writeFileSync(
    join(state, 'config.json'),
    JSON.stringify(
      AgentConfig.parse({
        protocol: PROTOCOL_VERSION,
        agentId: 'pi-1',
        roomId: 'r',
        timezone: 'UTC',
        issuedAt: 1,
        mode: 'normal',
        probes: [],
        actuators: [
          {
            id: 'light-1',
            roomId: 'r',
            potId: null,
            kind: 'light',
            name: 'light',
            enabled: true,
            binding: { driver: 'gpio', pin: 5 },
            maxRunMs: 0,
            mlPerSecond: null,
          },
          ...(hangs
            ? [
                {
                  id: 'fan-1',
                  roomId: 'r',
                  potId: null,
                  kind: 'fan' as const,
                  name: 'fan',
                  enabled: true,
                  binding: { driver: 'gpio' as const, pin: 6 },
                  maxRunMs: 0,
                  mlPerSecond: null,
                },
              ]
            : []),
        ],
        schedules: [
          {
            id: 's',
            target: { type: 'actuator', actuatorId: 'light-1' },
            rule: { kind: 'window', from: '00:00', to: '23:59' },
            enabled: true,
          },
          ...(hangs
            ? [
                {
                  id: 'f',
                  target: { type: 'actuator' as const, actuatorId: 'fan-1' },
                  rule: { kind: 'window' as const, from: '00:00', to: '23:59' },
                  enabled: true,
                },
              ]
            : []),
        ],
      }),
    ),
  );
  const child = spawn(process.execPath, [MAIN], {
    env: {
      ...process.env,
      PATH: `${bin}:${process.env['PATH']}`,
      GROVER_AGENT_ID: 'pi-1',
      GROVER_AGENT_TOKEN: 't',
      GROVER_DRIVERS: 'hardware',
      GROVER_AGENT_STATE: state,
      GROVER_HUB_MQTT: 'mqtt://127.0.0.1:9',
      ...env,
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => (stderr += d));
  // A process that never ends fails the test instead of hanging it.
  const guard = setTimeout(() => child.kill('SIGKILL'), 8000);
  const exited = new Promise<void>((r) => child.once('exit', () => r()));
  const levels = () =>
    readFileSync(log, 'utf8')
      .split('\n')
      .filter((l) => l && (!hangs || l.includes(' 5 ')))
      .map((l) => l.split(' ').at(-1));
  if (after === 'sigterm') {
    // The light is being switched on (the fake pinctrl logs, then sleeps): the process is still starting.
    for (let i = 0; i < 200 && levels().at(-1) !== 'dh'; i++) await new Promise((r) => setTimeout(r, 25));
    assert.equal(levels().at(-1), 'dh', `the light was being switched on: ${stderr}`);
    if (hangs) await new Promise((r) => setTimeout(r, 1500)); // the light is on now, the fan hangs
    child.kill('SIGTERM');
  }
  await exited;
  clearTimeout(guard);
  const result = levels();
  rmSync(dir, { recursive: true, force: true });
  return result;
}

test('a SIGTERM while the agent starts leaves every output off', async () => {
  const levels = await run({}, 'sigterm');
  assert.equal(levels.at(-1), 'dl');
});

test('an error while the agent starts leaves every output off', async () => {
  // A port out of range makes mqtt.connect, so start(), throw after the cached config switched the light on.
  const levels = await run({ GROVER_HUB_MQTT: 'mqtt://127.0.0.1:99999' }, 'exit');
  assert.ok(levels.includes('dh'), 'the light was switched on');
  assert.equal(levels.at(-1), 'dl');
});

test('a SIGTERM while an output hangs during the start still leaves the others off', async () => {
  const levels = await run({}, 'sigterm', true);
  assert.ok(levels.includes('dh'), 'the light was on');
  assert.equal(levels.at(-1), 'dl');
});
