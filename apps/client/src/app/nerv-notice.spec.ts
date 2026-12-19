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
    let existing: {
      toJSON: () => unknown;
      options: { applicationServerKey: ArrayBuffer };
      unsubscribe: () => Promise<boolean>;
    } | null;
    let permission: NotificationPermission;
    beforeEach(() => {
      subscribed = [];
      existing = null;
      permission = 'granted';
      const sub = { toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: 'BPk', auth: 'au' } }) };
      const pushManager = {
        getSubscription: async () => existing,
        subscribe: async (o: PushSubscriptionOptionsInit) => (subscribed.push(o), sub),
      };
      vi.stubGlobal('PushManager', function PushManager() {});
      vi.stubGlobal('Notification', { permission: 'default', requestPermission: async () => permission });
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

    /** `key` as the bytes a browser keeps in `options.applicationServerKey`. */
    const keyBytes = (key: string) =>
      Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)).buffer;

    it('review of #188: a subscription made with another hub key (a restore, new keys) is replaced', async () => {
      let unsubscribed = 0;
      existing = {
        toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/old', keys: { p256dh: 'BOld', auth: 'old' } }),
        options: { applicationServerKey: keyBytes('BOldKey_') },
        unsubscribe: async () => (unsubscribed++, true),
      };
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      const done = notices.enablePush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BNewKey-' }));
      await vi.waitFor(() => {
        const req = http.expectOne('/api/push/subscriptions');
        expect(req.request.body.endpoint).toBe(endpoint);
        req.flush(null, { status: 204, statusText: 'No Content' });
      });
      await done;
      expect(unsubscribed).toBe(1);
      expect(subscribed).toEqual([{ userVisibleOnly: true, applicationServerKey: 'BNewKey-' }]);
      expect(notices.push()).toBe('on');
    });

    it('B-033: checkPush shows off for a subscription made with another hub key, on for the same key', async () => {
      existing = {
        toJSON: () => ({ endpoint, keys: { p256dh: 'BPk', auth: 'au' } }),
        options: { applicationServerKey: keyBytes('BOldKey_') },
        unsubscribe: async () => true,
      };
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      let done = notices.checkPush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BNewKey-' }));
      await done;
      expect(notices.push()).toBe('off');
      done = notices.checkPush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BOldKey_' }));
      await done;
      expect(notices.push()).toBe('on');
    });

    it('review of #188: a subscription made with the same key is kept', async () => {
      let unsubscribed = 0;
      existing = {
        toJSON: () => ({ endpoint, keys: { p256dh: 'BPk', auth: 'au' } }),
        options: { applicationServerKey: keyBytes('BSameKey') },
        unsubscribe: async () => (unsubscribed++, true),
      };
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      const done = notices.enablePush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BSameKey' }));
      await vi.waitFor(() =>
        http.expectOne('/api/push/subscriptions').flush(null, { status: 204, statusText: 'No Content' }),
      );
      await done;
      expect([unsubscribed, subscribed.length]).toEqual([0, 0]);
      expect(notices.push()).toBe('on');
    });

    it('review of #188: says denied when the browser blocks notifications, failed when the hub refuses', async () => {
      const notices = TestBed.inject(Notices);
      const http = TestBed.inject(HttpTestingController);
      permission = 'denied';
      await notices.enablePush();
      expect(notices.push()).toBe('denied');
      http.expectNone('/api/push/key');
      permission = 'granted';
      const done = notices.enablePush();
      await vi.waitFor(() => http.expectOne('/api/push/key').flush({ publicKey: 'BKey' }));
      await vi.waitFor(() =>
        http.expectOne('/api/push/subscriptions').flush({ error: 'boom' }, { status: 500, statusText: 'Error' }),
      );
      await done;
      expect(notices.push()).toBe('failed');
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
