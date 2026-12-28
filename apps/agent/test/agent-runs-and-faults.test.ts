import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AgentConfig, PROTOCOL_VERSION, type Actuator, type Probe } from '@grover/contracts';
import { Agent } from '../src/agent.ts';
import { MockDrivers } from '../src/drivers/mock.ts';
import { Outbox } from '../src/outbox.ts';

// Agent paths no other test ran: a timed run of a switch, a scheduled probe read that fails, a probe read command
// that fails. Each agent has a cached config and no hub (MQTT to a closed port).

const mock = { driver: 'mock' as const };
const switchOf = (id: string, kind: Actuator['kind']): Actuator => ({
  id,
  roomId: 'r',
  potId: null,
  kind,
  name: id,
  enabled: true,
  binding: mock,
  maxRunMs: 0,
  mlPerSecond: null,
});
const tempProbe: Probe = {
  id: 'air',
  roomId: 'r',
  potId: null,
  kind: 'air_temperature',
  name: 'air',
  enabled: true,
  binding: mock,
  tank: null,
  alertBelow: null,
  alertAbove: null,
  calibration: null,
};

async function agentWith(
  config: Pick<AgentConfig, 'mode' | 'probes' | 'actuators'> & { schedules: unknown[] },
  drivers: MockDrivers,
  now: () => number,
): Promise<{ agent: Agent; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'grover-agent-'));
  const full = AgentConfig.parse({
    protocol: PROTOCOL_VERSION,
    agentId: 'pi-1',
    roomId: 'r',
    timezone: 'UTC',
    issuedAt: 1,
    ...config,
  });
  writeFileSync(join(dir, 'config.json'), JSON.stringify(full));
  const agent = new Agent(
    { agentId: 'pi-1', token: 't', hubUrl: 'mqtt://127.0.0.1:9', stateDir: dir, drivers: 'mock', version: 't' },
    drivers,
    now,
  );
  await agent.start();
  return { agent, dir };
}

function readings(dir: string): number {
  const outbox = new Outbox(join(dir, 'outbox.sqlite'));
  try {
    return outbox.peek().filter((e) => e.type === 'reading').length;
  } finally {
    outbox.close();
  }
}

function faults(dir: string): { subject: string; message: string }[] {
  const outbox = new Outbox(join(dir, 'outbox.sqlite'));
  try {
    return outbox.peek().flatMap((e) => (e.type === 'fault' ? [{ subject: e.subject, message: e.message }] : []));
  } finally {
    outbox.close();
  }
}

test('a timed run of a switch (an every rule with a duration) turns it on, then off after the duration', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  const { agent } = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [switchOf('fan', 'fan')],
      schedules: [
        {
          id: 'e',
          target: { type: 'actuator', actuatorId: 'fan' },
          rule: { kind: 'every', everyMinutes: 60, durationMs: 50 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  assert.equal(drivers.states.get('fan'), true, 'on at 10:00, the hour the rule fires');
  const end = Date.now() + 2000;
  while (drivers.states.get('fan') && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  assert.equal(drivers.states.get('fan'), false, 'off again once the 50 ms run is over');
  await agent.stop();
});

test('a switch turned on by hand after Stop all holds: the old timed run no longer ends it (B-053)', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  const { agent } = await agentWith(
    {
      mode: 'normal',
      probes: [],
      actuators: [switchOf('fan', 'fan')],
      schedules: [
        {
          id: 'e',
          target: { type: 'actuator', actuatorId: 'fan' },
          rule: { kind: 'every', everyMinutes: 1, durationMs: 600 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  try {
    assert.equal(drivers.states.get('fan'), true, 'on at 10:00, the minute the rule fires');
    await agent.execute({ id: 's', kind: 'stop_all', source: 'manual' });
    assert.equal(drivers.states.get('fan'), false, 'Stop all switched it off');
    const ack = await agent.execute({ id: 'h', kind: 'switch', actuatorId: 'fan', on: true, source: 'manual' });
    assert.equal(ack.ok, true);
    await new Promise((r) => setTimeout(r, 1000));
    assert.equal(drivers.states.get('fan'), true, 'the hand switch holds past the end of the old run');
  } finally {
    await agent.stop();
  }
});

test('a scheduled probe read that fails is reported as a fault of the probe, and stores no reading', async () => {
  const t = Date.parse('2026-06-01T10:00:00Z');
  const drivers = new MockDrivers();
  drivers.probe = async () => ({ read: async () => Promise.reject(new Error('bus error')) });
  const { agent, dir } = await agentWith(
    {
      mode: 'normal',
      probes: [tempProbe],
      actuators: [],
      schedules: [
        {
          id: 'p',
          target: { type: 'probe', probeId: 'air' },
          rule: { kind: 'every', everyMinutes: 60 },
          enabled: true,
        },
      ],
    },
    drivers,
    () => t,
  );
  const end = Date.now() + 2000;
  while (!faults(dir).length && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  await agent.stop();
  assert.deepEqual(faults(dir), [{ subject: 'probe air', message: 'bus error' }]);
  assert.equal(readings(dir), 0, 'no reading queued');
});

test('a probe read whose driver fails is answered with the error, not a value', async () => {
  const drivers = new MockDrivers();
  drivers.probe = async () => ({ read: async () => Promise.reject(new Error('bus error')) });
  const { agent } = await agentWith(
    { mode: 'normal', probes: [tempProbe], actuators: [], schedules: [] },
    drivers,
    Date.now,
  );
  const ack = await agent.execute({ id: 'r', kind: 'read', probeId: 'air', raw: false });
  assert.equal(ack.ok, false);
  assert.match(ack.error ?? '', /bus error/);
  await agent.stop();
});
