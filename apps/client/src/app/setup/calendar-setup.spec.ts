import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from '../hub';
import { Language } from '../language';
import { snapshot } from '../testing/rig-snapshot';
import { CalendarSetup } from './calendar-setup';

/** B-019: a target range whose minimum is above its maximum is named next to that range, in plain words. */
describe('CalendarSetup', () => {
  const languages = [
    { lang: 'en', labels: ['EC (mS/cm)', 'pH', 'Water °C', 'Level (cm)'], said: 'The minimum is above the maximum' },
    { lang: 'it', labels: ['EC (mS/cm)', 'pH', 'Acqua °C', 'Livello (cm)'], said: 'Il minimo è sopra il massimo' },
  ] as const;
  for (const { lang, labels, said } of languages)
    for (const label of labels) {
      it(`says a wrong ${label} range next to it and saves nothing (${lang})`, async () => {
        // Another spec's snapshot (without calendars) may sit in the Hub's cache when the specs share a worker.
        localStorage.removeItem('grover.snapshot');
        localStorage.setItem('grover.lang', lang);
        await TestBed.configureTestingModule({
          imports: [CalendarSetup],
          providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
        }).compileComponents();
        const http = TestBed.inject(HttpTestingController);
        const fixture = TestBed.createComponent(CalendarSetup);
        fixture.componentRef.setInput('id', 'new');
        fixture.detectChanges();
        const snap = { ...snapshot, calendars: [] };
        for (const r of http.match('/api/snapshot')) r.flush(snap);
        TestBed.inject(Hub).snapshot.set(snap as never);
        fixture.detectChanges();
        await fixture.whenStable();
        const el = fixture.nativeElement as HTMLElement;

        const name = el.querySelector<HTMLInputElement>('input[type=text]')!;
        name.value = 'Test calendar';
        name.dispatchEvent(new Event('input'));
        const phase = el.querySelector('section.phase')!;
        const range = [...phase.querySelectorAll('.field')].find(
          (f) => f.querySelector('span')?.textContent === label,
        )!;
        const [min, max] = [...range.querySelectorAll<HTMLInputElement>('input')];
        min!.value = String(Number(max!.value) + 1);
        min!.dispatchEvent(new Event('input'));
        await fixture.whenStable();

        el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
        await fixture.whenStable();

        expect(range.textContent).toContain(said);
        expect(TestBed.inject(Language).lang()).toBe(lang);
        expect(el.textContent).not.toContain('min must be <= max');
        http.expectNone((r) => r.method === 'PUT');
      });
    }
});
