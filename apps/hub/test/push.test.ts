import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { Alerts } from '../src/alerts.ts';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { Bus } from '../src/events.ts';
import { startHub, type RunningHub } from '../src/hub.ts';
import { NERV_SILENT_MS, NervWatch } from '../src/nerv-watch.ts';
import { Push, knownPushService, pushSubject, vapidKeys } from '../src/push.ts';
import { seedDemo } from '../src/seed.ts';
import { Store } from '../src/store.ts';

// F-008-T07: the hub's notices (F-008-T05) as Web Push, so they reach the owner with Grover's app closed. A fake push
// service stands in for the browser's: it records each push and decrypts it with the subscriber's keys (RFC 8291).

const b64u = (b: Buffer) => b.toString('base64url');
const hmac = (key: Buffer, data: Buffer) => createHmac('sha256', key).update(data).digest();

/** A browser's subscription: its P-256 key pair and auth secret, and the decryption a push service's client does. */
function device(endpoint: string) {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  const uaPublic = ecdh.getPublicKey();
  const decrypt = (body: Buffer): unknown => {
    const salt = body.subarray(0, 16);
    const idLen = body[20]!;
    const asPublic = body.subarray(21, 21 + idLen);
    const secret = ecdh.computeSecret(asPublic);
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]);
    const ikm = hmac(hmac(auth, secret), info).subarray(0, 32);
    const prk = hmac(salt, ikm);
    const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
    const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
    const data = body.subarray(21 + idLen);
    const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
    decipher.setAuthTag(data.subarray(-16));
    const plain = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]);
    return JSON.parse(plain.subarray(0, plain.lastIndexOf(2)).toString('utf8'));
  };
  return { sub: { endpoint, keys: { p256dh: b64u(uaPublic), auth: b64u(auth) } }, decrypt };
}

const IT = {
  silent: 'NERV non legge gli avvisi di Grover dal {when}.',
  serious: 'Avvisi gravi aperti: {list}',
  noneSerious: 'Nessun avviso grave aperto.',
  newSerious: 'Nuovo avviso grave mentre NERV non legge: {message}',
  back: 'NERV legge di nuovo gli avvisi di Grover.',
};

/** `answer` gives each call's status, or an Error for a network failure; one number answers every call. */
function rig(
  answer: number | ((call: number) => number | Error) = 201,
  subject: string | null = 'mailto:owner@example.com',
) {
  const store = new Store(openDb(':memory:'));
  seedDemo(store, 'pi-1');
  const clock = { now: Date.parse('2026-12-07T10:00:00Z') };
  const bus = new Bus();
  const alerts = new Alerts(store, bus, () => clock.now);
  const watch = new NervWatch(store, bus, alerts, { timezone: 'UTC', now: () => clock.now });
  const pushes: { endpoint: string; headers: Headers; body: Buffer }[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    pushes.push({ endpoint: url, headers: new Headers(init.headers), body: Buffer.from(init.body as Uint8Array) });
    const a = typeof answer === 'number' ? answer : answer(pushes.length);
    if (a instanceof Error) throw a;
    return new Response(null, { status: a });
  }) as typeof fetch;
  const push = new Push(store, bus, {
    keys: vapidKeys(null),
    subject,
    timezone: 'UTC',
    fetchFn,
    retryMs: 0,
  } as ConstructorParameters<typeof Push>[2]);
  return { store, clock, alerts, watch, push, pushes };
}

test('one push per notice to every subscription, worded in its language with the hub time zone', async () => {
  const { store, clock, alerts, watch, push, pushes } = rig();
  const phone = device('https://fcm.googleapis.com/fcm/send/phone');
  const laptop = device('https://web.push.apple.com/laptop');
  store.putPushSubscription({ ...phone.sub, lang: 'it', words: IT }, clock.now);
  store.putPushSubscription({ ...laptop.sub, lang: 'en', words: { ...IT, back: 'NERV reads again.' } }, clock.now);
  watch.read();
  alerts.raise({ key: 'probe:ph:below', roomId: 'grow-1', potId: null, level: 'warn', message: 'pH at 4.9.' });
  clock.now += NERV_SILENT_MS;
  watch.check();
  clock.now += 60_000;
  watch.read();
  await push.stop();
  // `silent`, then `back`: two notices, each sent once to each device.
  const toPhone = pushes.filter((p) => p.endpoint === phone.sub.endpoint);
  assert.equal(store.nervNotices().length, 2);
  assert.equal(toPhone.length, 2);
  assert.equal(pushes.length, 4);
  const first = toPhone[0]!;
  assert.match(first.headers.get('authorization') ?? '', /^vapid t=.+, k=/);
  assert.equal(first.headers.get('content-encoding'), 'aes128gcm');
  assert.deepEqual(phone.decrypt(first.body), {
    title: 'Grover',
    body: 'NERV non legge gli avvisi di Grover dal 7 dic, 10:00. Avvisi gravi aperti: pH at 4.9.',
    tag: `grover-nerv-${store.nervNotices()[0]!.id}`,
  });
  const lastToLaptop = pushes.filter((p) => p.endpoint === laptop.sub.endpoint).at(-1)!;
  assert.equal((laptop.decrypt(lastToLaptop.body) as { body: string }).body, 'NERV reads again.');
});

test('a subscription the push service has ended is deleted; push off sends nothing', async () => {
  const gone = rig(410);
  gone.store.putPushSubscription(
    { ...device('https://fcm.googleapis.com/fcm/send/old').sub, lang: 'it', words: IT },
    0,
  );
  gone.watch.read();
  gone.clock.now += NERV_SILENT_MS;
  gone.watch.check();
  await gone.push.stop();
  assert.equal(gone.pushes.length, 1);
  assert.deepEqual(gone.store.pushSubscriptions(), []);

  const off = rig(201, null);
  off.store.putPushSubscription({ ...device('https://fcm.googleapis.com/fcm/send/a').sub, lang: 'it', words: IT }, 0);
  off.watch.read();
  off.clock.now += NERV_SILENT_MS;
  off.watch.check();
  await off.push.stop();
  assert.equal(off.push.publicKey(), null);
  assert.equal(off.pushes.length, 0);
});

/** One notice to one subscription, answered by `answer`; what was sent and what is left. */
async function sendOnce(answer: number | ((call: number) => number | Error)) {
  const r = rig(answer);
  r.store.putPushSubscription({ ...device('https://fcm.googleapis.com/fcm/send/a').sub, lang: 'it', words: IT }, 0);
  r.watch.read();
  r.clock.now += NERV_SILENT_MS;
  r.watch.check();
  await r.push.stop();
  return { calls: r.pushes.length, kept: r.store.pushSubscriptions().length };
}

test('review of #188: 404 deletes the subscription; 403 keeps it without a retry', async () => {
  assert.deepEqual(await sendOnce(404), { calls: 1, kept: 0 });
  assert.deepEqual(await sendOnce(403), { calls: 1, kept: 1 });
});

test('review of #188: 429, 5xx and network errors are retried twice, then the subscription is kept', async () => {
  assert.deepEqual(await sendOnce(500), { calls: 3, kept: 1 });
  assert.deepEqual(await sendOnce((n) => (n === 1 ? 429 : 201)), { calls: 2, kept: 1 });
  assert.deepEqual(await sendOnce(() => new Error('fetch failed')), { calls: 3, kept: 1 });
  assert.deepEqual(await sendOnce((n) => (n < 3 ? new Error('fetch failed') : 201)), { calls: 3, kept: 1 });
});

test('B-033: a delete that throws after 404 or 410 is logged, not retried', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  for (const status of [404, 410]) {
    const r = rig(status);
    r.store.putPushSubscription({ ...device('https://fcm.googleapis.com/fcm/send/a').sub, lang: 'it', words: IT }, 0);
    r.store.deletePushSubscription = () => {
      throw new Error('database is locked');
    };
    r.watch.read();
    r.clock.now += NERV_SILENT_MS;
    r.watch.check();
    await r.push.stop();
    assert.equal(r.pushes.length, 1);
  }
  assert.equal(warn.mock.callCount(), 2);
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /database is locked/);
});

test('review of #188: a failure outside one send never rejects the queue (an unhandled rejection ends the hub)', async () => {
  const r = rig();
  r.store.pushSubscriptions = () => {
    throw new Error('database is locked');
  };
  r.watch.read();
  r.clock.now += NERV_SILENT_MS;
  r.watch.check();
  await r.push.stop();
});

test('review of #188: an endpoint with a port is not a known push service', () => {
  assert.equal(knownPushService('https://fcm.googleapis.com/fcm/send/a'), true);
  assert.equal(knownPushService('https://fcm.googleapis.com:8443/fcm/send/a'), false);
  assert.equal(knownPushService('https://web.push.apple.com:444/x'), false);
});

test('VAPID keys are made on first start in the data folder, owner-only, and kept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grover-vapid-'));
  try {
    const keys = vapidKeys(dir);
    assert.equal(statSync(join(dir, 'vapid.json')).mode & 0o777, 0o600);
    assert.deepEqual(vapidKeys(dir), keys);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("the subject: GROVER_PUSH_SUBJECT, else the hub's https address; a .local one turns push off", () => {
  assert.equal(loadConfig({ allowedHosts: ['pi.tailnet.ts.net'] }).pushSubject, 'https://pi.tailnet.ts.net');
  assert.equal(loadConfig({ allowedHosts: [] }).pushSubject, null);
  assert.equal(loadConfig({ pushSubject: 'mailto:owner@example.com' }).pushSubject, 'mailto:owner@example.com');
  assert.equal(pushSubject('https://grover.local'), null);
  assert.equal(pushSubject(null), null);
  assert.equal(pushSubject('https://pi.tailnet.ts.net'), 'https://pi.tailnet.ts.net');
});

describe('the push API', () => {
  let hub: RunningHub;
  let base: string;
  let full: string;
  let read: string;
  before(async () => {
    hub = await startHub(
      loadConfig({
        dbPath: ':memory:',
        httpPort: 0,
        mqttPort: 0,
        timezone: 'UTC',
        pushSubject: 'mailto:owner@example.com',
      }),
    );
    base = `http://127.0.0.1:${hub.httpPort}`;
    full = hub.store.issueApiToken('dashboard', 'full');
    read = hub.store.issueApiToken('nerv', 'read');
  });
  after(() => hub.close());
  const post = (token: string, body: unknown) =>
    fetch(`${base}/api/push/subscriptions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  test('gives the key, stores a subscription once per endpoint and refuses what it cannot send to', async () => {
    const key = await fetch(`${base}/api/push/key`, { headers: { authorization: `Bearer ${read}` } });
    assert.deepEqual(await key.json(), { publicKey: hub.push.publicKey() });
    const { sub } = device('https://fcm.googleapis.com/fcm/send/phone');
    const body = { ...sub, expirationTime: null, lang: 'it', words: IT };
    assert.equal((await post(read, body)).status, 403, 'a read-only token cannot subscribe');
    assert.equal((await post(full, body)).status, 204);
    assert.equal((await post(full, { ...body, lang: 'en' })).status, 204);
    assert.deepEqual(
      hub.store.pushSubscriptions().map((s) => [s.endpoint, s.lang]),
      [[sub.endpoint, 'en']],
    );
    assert.equal((await post(full, { ...body, endpoint: 'https://example.com/push' })).status, 400);
    assert.equal((await post(full, { ...body, endpoint: 'http://fcm.googleapis.com/fcm/send/x' })).status, 400);
    assert.equal((await post(full, { ...body, lang: 'not a language' })).status, 400);
    assert.equal((await post(full, { ...body, words: { ...IT, back: '' } })).status, 400);
    assert.equal((await post(full, { ...body, keys: { ...sub.keys, auth: 'not/base64url' } })).status, 400);
  });

  test('refuses a subscription while push is off', async () => {
    const off = await startHub(loadConfig({ dbPath: ':memory:', httpPort: 0, mqttPort: 0, timezone: 'UTC' }));
    try {
      const token = off.store.issueApiToken('dashboard', 'full');
      const res = await fetch(`http://127.0.0.1:${off.httpPort}/api/push/subscriptions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ...device('https://fcm.googleapis.com/fcm/send/x').sub, lang: 'it', words: IT }),
      });
      assert.equal(res.status, 409);
    } finally {
      await off.close();
    }
  });
});
