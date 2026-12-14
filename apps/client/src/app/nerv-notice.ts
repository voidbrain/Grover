import { Injectable, inject, signal } from '@angular/core';
import type { NervNotice } from '@grover/contracts';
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

/** A notice from the hub (F-008-T05) in the owner's language, as a system notification shows it. */
export function noticeText(n: NervNotice, i18n: Language): { title: string; body: string } {
  const silent = i18n.t('nerv.silent', { when: whenText(n.lastReadAt, i18n) });
  const list = n.alerts.map((a) => a.message).join(' ');
  const body =
    n.kind === 'back'
      ? i18n.t('nerv.back')
      : n.kind === 'alert'
        ? `${i18n.t('nerv.newSerious', { message: list })} ${silent}`
        : `${silent} ${list ? i18n.t('nerv.serious', { list }) : i18n.t('nerv.noneSerious')}`;
  return { title: 'Grover', body };
}

/**
 * Shows the hub's notices as system notifications while the client runs (an open tab or the installed app). Without
 * the owner's permission only the banner shows the outage.
 */
@Injectable({ providedIn: 'root' })
export class Notices {
  private readonly i18n = inject(Language);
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
}
