import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { NervNotice, NoticeWords, PushKey } from '@grover/contracts';
import { noticeBody } from '@grover/contracts/kinds';
import { Language } from './language';

/** When NERV last read, as the banner and the notices say it: day, month and 24-hour time in the chosen language. */
export function whenText(ms: number, i18n: Language): string {
  return new Intl.DateTimeFormat(i18n.lang(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(ms);
}

/** The words of the hub's notices in the chosen language, placeholders kept, as a Web Push subscription sends them. */
export function noticeWords(i18n: Language): NoticeWords {
  return {
    silent: i18n.t('nerv.silent'),
    serious: i18n.t('nerv.serious'),
    noneSerious: i18n.t('nerv.noneSerious'),
    newSerious: i18n.t('nerv.newSerious'),
    back: i18n.t('nerv.back'),
  };
}

/** A notice from the hub (F-008-T05) in the owner's language, as a system notification shows it. */
export function noticeText(n: NervNotice, i18n: Language): { title: string; body: string } {
  return { title: 'Grover', body: noticeBody(n, noticeWords(i18n), whenText(n.lastReadAt, i18n)) };
}

/** A subscription's application server key as the hub gives it (base64url, no padding). */
function keyText(key: ArrayBuffer | null): string | null {
  if (!key) return null;
  return btoa(String.fromCharCode(...new Uint8Array(key)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * This device's Web Push for the hub's notices (F-008-T07): `off` until turned on in Setup; `unsupported` without a
 * service worker or push (a dev build, an iPhone browser tab rather than the installed app); `denied` when the browser
 * blocks notifications; `unavailable` when the hub has push off; `failed` when subscribing went wrong.
 */
export type PushState = 'checking' | 'off' | 'on' | 'unsupported' | 'denied' | 'unavailable' | 'failed';

/**
 * Shows the hub's notices as system notifications while the client runs (an open tab or the installed app), and
 * subscribes this device to them as Web Push, so they arrive with the app closed too (F-008-T07). Without the owner's
 * permission only the banner shows the outage.
 */
@Injectable({ providedIn: 'root' })
export class Notices {
  private readonly i18n = inject(Language);
  private readonly http = inject(HttpClient);
  readonly push = signal<PushState>('checking');
  readonly permission = signal<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  async enable(): Promise<void> {
    if (this.permission() === 'unsupported') return;
    this.permission.set(await Notification.requestPermission());
  }

  async show(n: NervNotice): Promise<void> {
    if (this.permission() !== 'granted') return;
    const { title, body } = noticeText(n, this.i18n);
    const options = { body, tag: `grover-nerv-${n.id}`, icon: '/icon-192.png' };
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  }

  /** Whether this device is already subscribed. */
  async checkPush(): Promise<void> {
    const reg = await this.registration();
    if (!reg) return this.push.set('unsupported');
    if (this.permission() === 'denied') return this.push.set('denied');
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return this.push.set('off');
    try {
      const { publicKey } = await firstValueFrom(this.http.get<PushKey>('/api/push/key'));
      // Made with another hub key (a restore without vapid.json): every push would be refused.
      this.push.set(keyText(sub.options.applicationServerKey) === publicKey ? 'on' : 'off');
    } catch {
      this.push.set('on');
    }
  }

  /**
   * Asks for permission here, subscribes with the hub's key and sends the subscription with the words of the chosen
   * language; again after a language change, the hub words its pushes in the new one.
   */
  async enablePush(): Promise<void> {
    const reg = await this.registration();
    if (!reg) return this.push.set('unsupported');
    this.permission.set(await Notification.requestPermission());
    if (this.permission() !== 'granted') return this.push.set(this.permission() === 'denied' ? 'denied' : 'off');
    try {
      const { publicKey } = await firstValueFrom(this.http.get<PushKey>('/api/push/key'));
      if (!publicKey) return this.push.set('unavailable');
      let sub = await reg.pushManager.getSubscription();
      // Made with another hub key (a restore without vapid.json, new keys): the push service would refuse every push.
      if (sub && keyText(sub.options.applicationServerKey) !== publicKey) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      await firstValueFrom(
        this.http.post('/api/push/subscriptions', {
          ...sub.toJSON(),
          lang: this.i18n.lang(),
          words: noticeWords(this.i18n),
        }),
      );
      this.push.set('on');
    } catch {
      this.push.set('failed');
    }
  }

  private async registration(): Promise<ServiceWorkerRegistration | undefined> {
    if (this.permission() === 'unsupported' || typeof PushManager === 'undefined') return undefined;
    return navigator.serviceWorker?.getRegistration();
  }
}
