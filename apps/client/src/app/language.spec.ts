import { TestBed } from '@angular/core/testing';
import { messages } from './i18n';
import { Language } from './language';

describe('messages', () => {
  it('has the same keys in Italian and English', () => {
    const it = Object.keys(messages.it).sort();
    const en = Object.keys(messages.en).sort();
    expect(
      it.filter((k) => !en.includes(k)),
      'in Italian only',
    ).toEqual([]);
    expect(
      en.filter((k) => !it.includes(k)),
      'in English only',
    ).toEqual([]);
  });

  it('has no empty text and the same placeholders in both languages', () => {
    const holders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(messages.en) as (keyof typeof messages.en)[]) {
      expect(messages.it[key], key).not.toBe('');
      expect(holders(messages.it[key]), key).toEqual(holders(messages.en[key]));
    }
  });
});

describe('Language', () => {
  beforeEach(() => localStorage.removeItem('grover.lang'));

  it('is Italian by default', () => {
    const l = TestBed.inject(Language);
    expect(l.lang()).toBe('it');
    expect(l.t('shell.setup')).toBe('Impostazioni');
  });

  it('switches to English and remembers the choice', () => {
    TestBed.inject(Language).set('en');
    expect(localStorage.getItem('grover.lang')).toBe('en');
    TestBed.resetTestingModule();
    const again = TestBed.inject(Language);
    expect(again.lang()).toBe('en');
    expect(again.t('shell.setup')).toBe('Setup');
  });

  it('ignores a saved value that is not a language', () => {
    localStorage.setItem('grover.lang', 'fr');
    expect(TestBed.inject(Language).lang()).toBe('it');
  });

  it('fills placeholders and formats numbers and times in the chosen language', () => {
    const l = TestBed.inject(Language);
    expect(l.t('probe.stats', { min: 1, avg: 2, max: 3, unit: 'pH', n: 4 })).toBe(
      'min 1 · media 2 · max 3 pH · 4 letture',
    );
    expect(l.num(1.5)).toBe('1,5');
    l.set('en');
    expect(l.num(1.5)).toBe('1.5');
    expect(l.t('probe.stats', { min: 1, avg: 2, max: 3, unit: 'pH', n: 4 })).toBe(
      'min 1 · avg 2 · max 3 pH · 4 readings',
    );
    expect(l.time(new Date(2026, 10, 27, 14, 5, 9).getTime())).toBe('14:05:09');
  });
});
