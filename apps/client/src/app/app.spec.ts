import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { ago, health, targetRange } from './format';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
  });

  it('shows the brand and an offline badge before the hub answers', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('Grover');
    expect(el.querySelector('.conn')?.textContent).toContain('Offline');
  });

  it('switches the header to English with a control and keeps the choice', async () => {
    localStorage.removeItem('grover.lang');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav a:last-child')?.textContent).toContain('Impostazioni');
    el.querySelector<HTMLButtonElement>('.lang button[lang="en"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('nav a:last-child')?.textContent).toContain('Setup');
    expect(localStorage.getItem('grover.lang')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(el.querySelector('.lang button[lang="en"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.lang button[lang="it"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('fieldset.lang legend')).not.toBeNull();
    localStorage.removeItem('grover.lang');
  });
});

describe('format', () => {
  const phase = {
    ec: { min: 1.3, max: 1.8 },
    ph: { min: 5.5, max: 6 },
    waterTemp: { min: 15, max: 35 },
    waterLevel: { min: 10, max: 90 },
  } as never;

  it('classifies readings against the phase range', () => {
    const r = targetRange('ec', phase);
    expect(health(1.0, r, 1000, 2000)).toBe('low');
    expect(health(1.5, r, 1000, 2000)).toBe('ok');
    expect(health(2.0, r, 1000, 2000)).toBe('high');
    expect(health(1.5, r, 0, 2 * 3_600_000)).toBe('stale');
    expect(targetRange('air_temperature', phase)).toBeNull();
  });

  it('formats relative times', () => {
    expect(ago(null, 0)).toBe('never');
    expect(ago(0, 90_000)).toBe('2 min ago');
  });
});

describe('pairing with the hub (B-031)', () => {
  let http: HttpTestingController;
  beforeEach(async () => {
    localStorage.setItem('grover.lang', 'en');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => localStorage.removeItem('grover.lang'));

  const unauthorized = (reason: 'missing' | 'wrong') => ({ status: 401, statusText: 'Unauthorized', reason });

  it('tells a device with no token how to pair, and pairs with a pasted token', async () => {
    const fixture = TestBed.createComponent(App);
    const { status, statusText, reason } = unauthorized('missing');
    http.expectOne('/api/snapshot').flush({ error: 'a token is needed', reason }, { status, statusText });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pair')?.textContent).toContain('npm run hub -- token');
    const input = el.querySelector<HTMLInputElement>('.pair input')!;
    input.value = 'invented-test-token';
    input.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('.pair form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'GET', url: '/api/session' }); // each visit renews the cookie
    const pair = http.expectOne({ method: 'POST', url: '/api/session' });
    expect(pair.request.body).toEqual({ token: 'invented-test-token' });
    pair.flush({ name: 'phone', scope: 'full' });
    await fixture.whenStable();
    http.expectOne('/api/snapshot').flush({ error: 'not in this test' }, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.pair')).toBeNull();
  });

  it('pairs from the link, removes the token from the address, and says so when the link is not valid', async () => {
    history.replaceState(null, '', '/#token=invented-link-token');
    const fixture = TestBed.createComponent(App);
    const pair = http.expectOne('/api/session');
    expect(pair.request.body).toEqual({ token: 'invented-link-token' });
    expect(location.hash).toBe('');
    const { status, statusText, reason } = unauthorized('wrong');
    pair.flush({ error: 'not known', reason }, { status, statusText });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.pair')?.textContent).toContain('not valid');
  });
});
