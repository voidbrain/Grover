import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { NervNotice } from '@grover/contracts';
import { App } from './app';
import { Hub } from './hub';
import { Language } from './language';
import { noticeText } from './nerv-notice';
import { snapshot } from './testing/rig-snapshot';

// F-008-T05: the banner while NERV is not reading Grover's alerts, and the words of the hub's notices.

const READ = Date.UTC(2026, 11, 7, 9, 5);
const notice = (kind: NervNotice['kind'], alerts: NervNotice['alerts'] = []): NervNotice => ({
  id: 1,
  at: READ + 30 * 60_000,
  kind,
  lastReadAt: READ,
  alerts,
});

describe('NERV notices', () => {
  beforeEach(async () => {
    localStorage.removeItem('grover.lang');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });
  afterEach(() => localStorage.removeItem('grover.lang'));

  it('shows a banner while NERV is not reading, in Italian and English, and hides it when reads return', async () => {
    const fixture = TestBed.createComponent(App);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set({ ...(snapshot as object), nerv: { lastReadAt: READ, silent: true } } as never);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const banner = () => el.querySelector('bx-alert.nerv')?.textContent ?? '';
    expect(banner()).toContain('NERV non legge gli avvisi di Grover dal');
    TestBed.inject(Language).set('en');
    fixture.detectChanges();
    expect(banner()).toContain("NERV has not read Grover's alerts since");
    hub.snapshot.update((s) => s && { ...s, nerv: { lastReadAt: READ + 3_600_000, silent: false } });
    fixture.detectChanges();
    expect(el.querySelector('bx-alert.nerv')).toBeNull();
  });

  it('words each notice in the chosen language, listing the serious alerts', () => {
    const i18n = TestBed.inject(Language);
    const ph = { key: 'probe:ph:below', since: READ, message: 'pH at 4.9, below 5.5.' };
    const silent = noticeText(notice('silent', [ph]), i18n);
    expect(silent.title).toBe('Grover');
    expect(silent.body).toContain('NERV non legge gli avvisi di Grover dal');
    expect(silent.body).toContain('pH at 4.9, below 5.5.');
    expect(noticeText(notice('silent'), i18n).body).toContain('Nessun avviso grave aperto');
    expect(noticeText(notice('alert', [ph]), i18n).body).toContain('pH at 4.9, below 5.5.');
    expect(noticeText(notice('back'), i18n).body).toBe('NERV legge di nuovo gli avvisi di Grover.');
    i18n.set('en');
    expect(noticeText(notice('silent', [ph]), i18n).body).toContain("NERV has not read Grover's alerts since");
    expect(noticeText(notice('silent'), i18n).body).toContain('No serious alert open');
    expect(noticeText(notice('back'), i18n).body).toBe("NERV reads Grover's alerts again.");
  });
});
