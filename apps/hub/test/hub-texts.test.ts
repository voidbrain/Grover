import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { HUB_TEXT_CODES, type Alert, type HubText } from '@grover/contracts';
import { loadConfig } from '../src/config.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { seedDemo } from '../src/seed.ts';

// F-104-T06: alerts and refusals the hub makes reach the client as codes, and the client words them in Italian.
// The client's own i18n module, loaded at run time (the client is type-checked by its own tsconfig).
const client = new URL('../../client/src/app/i18n.ts', import.meta.url).href;
const { hubText, isMessageKey } = (await import(client)) as {
  hubText: (lang: 'it' | 'en', message: string, text?: HubText) => string;
  isMessageKey: (key: string) => boolean;
};
let hub: RunningHub;
let base: string;
let token: string;
before(async () => {
  hub = await startHub(loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, timezone: 'UTC' }));
  seedDemo(hub.store, 'pi-1');
  base = `http://127.0.0.1:${hub.httpPort}`;
  token = hub.store.issueApiToken('dashboard', 'full');
});
after(async () => hub.close());

const api = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as any };
};

test('every hub text code has a client message in Italian and English', () => {
  for (const code of HUB_TEXT_CODES) assert.ok(isMessageKey(`hub.${code}`), `hub.${code}`);
});

test('a low tank alert from a reading reaches the client and reads in Italian, numbers and tank named', async () => {
  const at = Date.now();
  hub.store.addReading({ probeId: 'tank-grow', value: 2.5, at });
  hub.bus.emit({ type: 'reading', reading: { probeId: 'tank-grow', value: 2.5, at } });
  const { status, json } = await api('GET', '/api/snapshot');
  assert.equal(status, 200);
  const alert = (json.alerts as Alert[]).find((a) => a.key === 'probe:tank-grow:below');
  assert.ok(alert?.text, 'the alert carries its code');
  assert.match(alert.message, /^Grow tank low \(2\.5/, 'NERV still reads the English message');
  assert.equal(
    hubText('it', alert.message, alert.text),
    'Serbatoio Grow basso (2,5, avviso sotto 3): riempilo. Fino ad allora le alimentazioni che lo usano vengono rifiutate.',
  );
  assert.equal(hubText('en', alert.message, alert.text), alert.message);
});

test('a command refusal reaches the client with its code and reads in Italian', async () => {
  assert.equal((await api('PUT', '/api/rooms/grow-1/mode', { mode: 'silent' })).status, 200);
  const { status, json } = await api('POST', '/api/actuators/fan/switch', { on: true });
  assert.equal(status, 409);
  assert.equal(json.error, 'room is silent: only lights can switch on');
  assert.equal(
    hubText('it', json.error, json.text as HubText),
    'La stanza è in modalità silenziosa: si accendono solo le luci.',
  );
});

test('a code the client does not know, or no code, shows the hub message', () => {
  assert.equal(hubText('it', 'plain', undefined), 'plain');
  assert.equal(hubText('it', 'newer hub', { code: 'refuse.future' as never, params: {} }), 'newer hub');
});
