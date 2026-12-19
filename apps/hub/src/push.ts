import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { generateVapidKeys, sendWebPush, validateVapidSubject, type VapidKeys } from '@voidbrain/web-push';
import { noticeBody, type NervNotice } from '@grover/contracts';
import { z } from 'zod';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

const KeysFile = z.object({ publicKey: z.string().min(1), privateKey: z.string().min(1) });

/**
 * The hub's VAPID keys (F-008-T07): made on first start and kept in the data folder (`vapid.json`, readable by the
 * hub's user only), never in Git; in memory for an in-memory database. New keys would end every subscription.
 */
export function vapidKeys(dataDir: string | null): VapidKeys {
  if (dataDir === null) return generateVapidKeys();
  const file = join(dataDir, 'vapid.json');
  if (existsSync(file)) return KeysFile.parse(JSON.parse(readFileSync(file, 'utf8')));
  const keys = generateVapidKeys();
  writeFileSync(file, JSON.stringify(keys), { mode: 0o600, flag: 'wx' });
  return keys;
}

/** The subject, or null (push off) when it is missing or one a push service would refuse (a `.local` host). */
export function pushSubject(value: string | null): string | null {
  if (value === null) return null;
  try {
    return validateVapidSubject(value);
  } catch (err) {
    console.warn(`web push is off: ${(err as Error).message}`);
    return null;
  }
}

/** The push services browsers subscribe with. The endpoint comes from the subscriber: the hub posts to these only. */
const PUSH_SERVICES = [
  /^fcm\.googleapis\.com$/,
  /\.push\.apple\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];
export function knownPushService(endpoint: string): boolean {
  const url = new URL(endpoint);
  return url.port === '' && PUSH_SERVICES.some((host) => host.test(url.hostname));
}

/** Retries of one push after a 429, a 5xx or a network error, `retryMs` apart. */
const RETRIES = 2;

/**
 * Sends the hub's notices (F-008-T05) as Web Push (F-008-T07), so they reach the owner's devices with Grover's app
 * closed: one push per notice to every subscription, worded in its language. A subscription the push service has
 * ended (404, 410) is deleted; a 429, a 5xx or a network error is retried twice; another failure is logged, and the
 * next notice or the client's banner remains.
 */
export class Push {
  private readonly store: Store;
  private readonly keys: VapidKeys;
  private readonly subject: string | null;
  private readonly timezone: string;
  private readonly fetchFn: typeof fetch | undefined;
  private readonly retryMs: number;
  private readonly off: () => void;
  /** The sends under way, one notice after another; `stop` waits for them, before the database closes. */
  private sending = Promise.resolve();

  constructor(
    store: Store,
    bus: Bus,
    opts: { keys: VapidKeys; subject: string | null; timezone: string; fetchFn?: typeof fetch; retryMs?: number },
  ) {
    this.store = store;
    this.keys = opts.keys;
    this.subject = opts.subject;
    this.timezone = opts.timezone;
    this.fetchFn = opts.fetchFn;
    this.retryMs = opts.retryMs ?? 2000;
    this.off = bus.on((ev) => {
      const notice = ev.type === 'nerv' ? ev.notice : null;
      // Never rejects: an unhandled rejection would end the hub.
      if (notice)
        this.sending = this.sending
          .then(() => this.send(notice))
          .catch((err: unknown) => console.error(`web push: notice ${notice.id} not sent: ${(err as Error).message}`));
    });
  }

  /** The key a browser subscribes with; null while push is off. */
  publicKey(): string | null {
    return this.subject === null ? null : this.keys.publicKey;
  }

  async send(notice: NervNotice): Promise<void> {
    if (this.subject === null) return;
    const vapid = { ...this.keys, subject: this.subject };
    await Promise.all(
      this.store.pushSubscriptions().map(async (sub) => {
        const when = new Intl.DateTimeFormat(sub.lang, {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
          timeZone: this.timezone,
        }).format(notice.lastReadAt);
        const payload = { title: 'Grover', body: noticeBody(notice, sub.words, when), tag: `grover-nerv-${notice.id}` };
        for (let attempt = 0; ; attempt++) {
          const retry = attempt < RETRIES;
          try {
            const res = await sendWebPush({ endpoint: sub.endpoint, ...sub.keys }, payload, vapid, this.fetchFn);
            if (res.expired) {
              try {
                this.store.deletePushSubscription(sub.endpoint);
              } catch (err) {
                console.warn(`web push: subscription not deleted: ${(err as Error).message}`);
              }
            } else if (!res.ok && retry && (res.status === 429 || res.status >= 500)) {
              await setTimeout(this.retryMs);
              continue;
            } else if (!res.ok) console.warn(`web push refused (${res.status}${res.reason ? ` ${res.reason}` : ''})`);
          } catch (err) {
            if (retry) {
              await setTimeout(this.retryMs);
              continue;
            }
            console.warn(`web push failed: ${(err as Error).message}`);
          }
          return;
        }
      }),
    );
  }

  async stop(): Promise<void> {
    this.off();
    await this.sending;
  }
}
