import { DOCUMENT, registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { Injectable, inject, signal } from '@angular/core';
import type { OperatingMode } from '@grover/contracts';
import type { HubText } from '@grover/contracts/kinds';
import type { TankRoleId } from '@grover/contracts/kinds';
import { type Lang, type MessageKey, hubText, messages, translate } from './i18n';

// DecimalPipe, PercentPipe and DatePipe read this when a template passes the chosen language as their locale.
registerLocaleData(localeIt, 'it');

const KEY = 'grover.lang';

function saved(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'en' || v === 'it' ? v : 'it';
  } catch {
    return 'it';
  }
}

/** The chosen language (Italian by default, remembered in the browser) and everything that follows it. */
@Injectable({ providedIn: 'root' })
export class Language {
  private readonly doc = inject(DOCUMENT);
  readonly lang = signal<Lang>(saved());

  constructor() {
    this.doc.documentElement.lang = this.lang();
  }

  set(lang: Lang): void {
    this.lang.set(lang);
    this.doc.documentElement.lang = lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* storage unavailable: the choice lasts until reload */
    }
  }

  /** The text for `key` in the chosen language, with `{name}` placeholders filled. Reads the signal, so templates update. */
  t(key: MessageKey, params: Record<string, string | number> = {}): string {
    return translate(this.lang(), key, params);
  }

  /** A text the hub made (an alert, a refusal) in the chosen language; its English message for an unknown code. */
  hub(message: string, text?: HubText): string {
    return hubText(this.lang(), message, text);
  }

  /** How long ago `at` was, "2 min ago" / "2 min fa"; "never" for no time at all. */
  ago(at: number | undefined | null, now: number): string {
    if (at == null) return this.t('ago.never');
    const s = Math.max(0, Math.round((now - at) / 1000));
    if (s < 60) return this.t('ago.s', { n: s });
    if (s < 3600) return this.t('ago.min', { n: Math.round(s / 60) });
    if (s < 86_400) return this.t('ago.h', { n: Math.round(s / 3600) });
    return this.t('ago.d', { n: Math.round(s / 86_400) });
  }

  /** A probe name that already says "shared", in either language (a hub-named "pH (shared)" stays once). */
  saysShared(title: string): boolean {
    const t = title.toLowerCase();
    return t.includes(messages.it['tile.sharedWord']) || t.includes(messages.en['tile.sharedWord']);
  }

  /** An operating mode's name: normal, silent, off. */
  mode(m: OperatingMode): string {
    return this.t(`mode.${m}`);
  }

  /** A reading's state worth a word: low, high, stale. */
  health(h: 'low' | 'high' | 'stale'): string {
    return this.t(`health.${h}`);
  }

  /** The name of a tank (supply tanks and the mixing tank). */
  tank(role: TankRoleId): string {
    return this.t(`tank.${role}`);
  }

  /** "from seed", "1st cutting" / "da seme", "1ª talea". */
  generation(n: number): string {
    if (n === 0) return this.t('gen.seed');
    const v = n % 100;
    const en = v >= 11 && v <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
    return this.t('gen.cutting', { ord: this.lang() === 'en' ? `${n}${en}` : `${n}ª` });
  }

  /** A number in the chosen language's format (1,5 in Italian, 1.5 in English). */
  num(n: number, maxFraction = 2): string {
    return new Intl.NumberFormat(this.lang(), { maximumFractionDigits: maxFraction }).format(n);
  }

  /** A time of day, `HH:mm:ss`, in the chosen language's convention. */
  time(ms: number): string {
    return new Intl.DateTimeFormat(this.lang(), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).format(ms);
  }

  /** A calendar day the hub names `YYYY-MM-DD`, as written in the chosen language: 20/11/2026, 2026-11-20. */
  day(iso: string): string {
    const [y, m, d] = iso.split('-');
    return this.lang() === 'it' ? `${d}/${m}/${y}` : iso;
  }

  /** An instant as local date and time, `HH:mm` with the date as `day` writes it. */
  stamp(ms: number): string {
    const d = new Date(ms);
    const p = (n: number) => String(n).padStart(2, '0');
    const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    return `${this.day(day)} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
}
