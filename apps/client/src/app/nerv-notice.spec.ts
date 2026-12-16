import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { NervNotice } from '@grover/contracts';
import { App } from './app';
import { Hub } from './hub';
import { Language } from './language';
import { Notices, noticeText } from './nerv-notice';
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

  describe('Web Push from Setup (F-008-T07)', () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/phone';
    let subscribed: PushSubscriptionOptionsInit[];
    let existing: { toJSON: () => unknown } | null;
    beforeEach(() => {
      subscribed = [];
      existing = null;
      const sub = { toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: 'BPk', auth: 'au' } }) };
      const pushManager = {
        getSubscription: async () => existing,
        subscribe: async (o: PushSubscriptionOptionsInit) => (subscribed.push(o), sub),
      };
      vi.stubGlobal('PushManager', function PushManager() {});
      vi.stubGlobal('Notification', { permission: 'default', requestPermission: async () => 'granted' });
      Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: { getRegistration: async () => ({ pushManager }) },
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(navigator, 'serviceWorker');
    });

    it('asks for permission, subscribes with the hub key and sends the words of the chosen language', async () => {
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      await notices.checkPush();
      expect(notices.push()).toBe('off');
      const done = notices.enablePush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BKey' }));
      await vi.waitFor(() => {
        const req = http.expectOne('/api/push/subscriptions');
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toMatchObject({ endpoint, keys: { p256dh: 'BPk', auth: 'au' }, lang: 'it' });
        expect(req.request.body.words.silent).toBe('NERV non legge gli avvisi di Grover dal {when}.');
        expect(req.request.body.words.serious).toContain('{list}');
        req.flush(null, { status: 204, statusText: 'No Content' });
      });
      await done;
      expect(subscribed).toEqual([{ userVisibleOnly: true, applicationServerKey: 'BKey' }]);
      expect(notices.push()).toBe('on');
    });

    it('says when the hub has push off, and when the browser has no push', async () => {
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      const done = notices.enablePush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: null }));
      await done;
      expect(notices.push()).toBe('unavailable');
      vi.stubGlobal('PushManager', undefined);
      await notices.checkPush();
      expect(notices.push()).toBe('unsupported');
    });
  });
});
