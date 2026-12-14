import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { type Lang, type MessageKey, messages } from './i18n';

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
    return messages[this.lang()][key].replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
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
}
