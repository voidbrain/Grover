import { TestBed } from '@angular/core/testing';
import { isMessageKey, messages, translate } from './i18n';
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

  it('words a hub text by its code in the chosen language, and keeps the hub message for no code', () => {
    const l = TestBed.inject(Language);
    const text = { code: 'alert.probeAbove', params: { probe: 'Air temp', value: 31.5, threshold: 30 } } as const;
    expect(l.hub('Air temp at 31.5, above 30.', text)).toBe('Air temp a 31,5, sopra 30.');
    l.set('en');
    expect(l.hub('Air temp at 31.5, above 30.', text)).toBe('Air temp at 31.5, above 30.');
    expect(l.hub('the agent could not read the probe')).toBe('the agent could not read the probe');
  });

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

  it('words how long ago, plant generations and shared probes in both languages (F-104-T02)', () => {
    const l = TestBed.inject(Language);
    expect(l.ago(null, 0)).toBe('mai');
    expect(l.ago(0, 90_000)).toBe('2 min fa');
    expect(l.ago(0, 3 * 86_400_000)).toBe('3 gg fa');
    expect(l.generation(0)).toBe('da seme');
    expect(l.generation(1)).toBe('1ª talea');
    expect(l.saysShared('pH (condiviso)')).toBe(true);
    expect(l.saysShared('pH (Shared)')).toBe(true);
    expect(l.saysShared('pH')).toBe(false);
    l.set('en');
    expect(l.ago(null, 0)).toBe('never');
    expect(l.ago(0, 90_000)).toBe('2 min ago');
    expect(l.generation(0)).toBe('from seed');
    expect(l.generation(2)).toBe('2nd cutting');
    expect(l.generation(11)).toBe('11th cutting');
    expect(l.mode('silent')).toBe('silent');
  });

  it('writes days and instants in the language: 20/11/2026 and 2026-11-20', () => {
    const l = TestBed.inject(Language);
    const ms = new Date(2026, 10, 20, 7, 5).getTime();
    expect(l.day('2026-11-20')).toBe('20/11/2026');
    expect(l.stamp(ms)).toBe('20/11/2026 07:05');
    l.set('en');
    expect(l.day('2026-11-20')).toBe('2026-11-20');
    expect(l.stamp(ms)).toBe('2026-11-20 07:05');
  });
});

describe('translate', () => {
  it('fills placeholders in the language asked and leaves an unknown one visible', () => {
    expect(translate('it', 'ago.min', { n: 3 })).toBe('3 min fa');
    expect(translate('en', 'ago.min', { n: 3 })).toBe('3 min ago');
    expect(translate('en', 'ago.min')).toBe('{n} min ago');
  });

  it('tells a message key from free text', () => {
    expect(isMessageKey('form.check')).toBe(true);
    expect(isMessageKey('The minimum is above the maximum')).toBe(false);
    expect(isMessageKey('toString')).toBe(false);
  });
});
