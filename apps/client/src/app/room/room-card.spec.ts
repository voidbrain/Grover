import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from '../hub';
import { snapshot } from '../testing/rig-snapshot';
import { RoomCard } from './room-card';

/** The room card after the pump control and tiles moved out (F-015): runs and switches behave as before. */
describe('RoomCard', () => {
  // These cases read the English words; the Italian case below checks the default language (F-104-T02).
  beforeEach(() => localStorage.setItem('grover.lang', 'en'));
  afterEach(() => localStorage.removeItem('grover.lang'));

  it('runs a pump once and keeps Run disabled while it waits (B-005); switches go through the hub', async () => {
    await TestBed.configureTestingModule({
      imports: [RoomCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RoomCard);
    fixture.componentRef.setInput('room', snapshot.rooms[0]);
    fixture.detectChanges();
    for (const r of http.match('/api/snapshot')) r.flush(snapshot);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set(snapshot as never);
    hub.connected.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const pumps = el.querySelector('section[aria-label=Pumps]')!;
    const grow = [...pumps.querySelectorAll('li')].find((li) => li.textContent!.includes('pump-grow'))!;
    const run = [...grow.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Run')!;
    expect(run.disabled).toBe(false);
    run.click();
    fixture.detectChanges();
    http.expectOne('/api/actuators/pump-grow/run').flush({ commandId: 'c', ok: true, error: null, value: 2000 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(run.disabled).toBe(true);
    expect(grow.textContent).toContain('waiting');

    // A shared probe the owner named "pH (Shared)" is not labelled "(shared)" twice, whatever the case.
    const shared = [...el.querySelectorAll('.probe')].filter((t) => /\(shared\)/i.test(t.textContent!));
    expect(shared.length).toBeGreaterThan(0);
    for (const t of shared) expect(t.textContent!.match(/\(shared\)/gi)!.length).toBe(1);

    const light = el.querySelector<HTMLButtonElement>('[role=switch]')!;
    light.click();
    expect(http.expectOne((r) => r.url.endsWith('/switch')).request.body).toEqual({ on: true });
  });

  it('F-028-T03: shows remaining time badge on a timed switch and cancels it via DELETE /api/actuators/:id/timer', async () => {
    await TestBed.configureTestingModule({
      imports: [RoomCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const firstSwitch = snapshot.actuators.find((a) => a.kind === 'light')!;
    const now = Date.now();
    const snapWithTimer = {
      ...snapshot,
      timers: [
        {
          id: 1,
          actuatorId: firstSwitch.id,
          roomId: snapshot.rooms[0]!.id,
          on: false,
          setAt: now,
          dueAt: now + 90 * 60_000,
        },
      ],
    };
    const fixture = TestBed.createComponent(RoomCard);
    fixture.componentRef.setInput('room', snapWithTimer.rooms[0]);
    fixture.detectChanges();
    for (const r of http.match('/api/snapshot')) r.flush(snapWithTimer);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set(snapWithTimer as never);
    hub.connected.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const badge = el.querySelector(`[data-testid="timer-${firstSwitch.id}"]`);
    expect(badge).not.toBeNull();
    expect(badge!.textContent).toContain('1 h 30 min left');
    badge!.querySelector<HTMLButtonElement>('button')!.click();
    const del = http.expectOne(`/api/actuators/${firstSwitch.id}/timer`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ cancelled: true });
    await fixture.whenStable();
    for (const r of http.match('/api/snapshot')) r.flush({ ...snapWithTimer, timers: [] });
  });

  it('B-040: switches a light, fan or loop for 1 to 1440 minutes, never a pump, then shows its timer', async () => {
    await TestBed.configureTestingModule({
      imports: [RoomCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RoomCard);
    fixture.componentRef.setInput('room', snapshot.rooms[0]);
    fixture.detectChanges();
    for (const r of http.match('/api/snapshot')) r.flush(snapshot);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set(snapshot as never);
    hub.connected.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const timed = [...el.querySelectorAll('[data-testid^="timed-"]')].map((t) => t.getAttribute('data-testid'));
    expect(timed).toEqual(['timed-light', 'timed-pot-1-loop']);

    const light = el.querySelector('[data-testid="timed-light"]')!;
    const minutes = light.querySelector<HTMLInputElement>('input')!;
    const button = light.querySelector<HTMLButtonElement>('button')!;
    const type = (value: string) => {
      minutes.value = value;
      minutes.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    for (const bad of ['0', '1441', '1.5', '']) {
      type(bad);
      expect(button.disabled, `"${bad}" minutes`).toBe(true);
      expect(light.textContent).toContain('1 to 1440');
    }
    for (const good of ['1', '1440', '120']) {
      type(good);
      expect(button.disabled, `"${good}" minutes`).toBe(false);
    }
    expect(button.textContent).toContain('On for 120 min');
    button.click();
    const req = http.expectOne('/api/actuators/light/switch');
    expect(req.request.body).toEqual({ on: true, durationMinutes: 120 });
    const settle = () => new Promise((resolve) => setTimeout(resolve));
    req.flush({ commandId: 'c', ok: true, error: null, value: null });
    await settle();
    const now = Date.now();
    const timer = { id: 1, actuatorId: 'light', roomId: 'grow-1', on: true, setAt: now, dueAt: now + 120 * 60_000 };
    http.expectOne('/api/snapshot').flush({ ...snapshot, timers: [timer] });
    await settle();
    // The spec has no live socket: say it is connected and that the light reported on.
    hub.connected.set(true);
    hub.active.set(new Set(['light']));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="timer-light"]')).not.toBeNull();

    // A light that is on is offered the other way: off for a while.
    expect(button.textContent).toContain('Off for 120 min');
    button.click();
    expect(http.expectOne('/api/actuators/light/switch').request.body).toEqual({ on: false, durationMinutes: 120 });
  });

  it('B-040: a switch the agent refuses still takes away the timer the hub ended for it', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const hub = TestBed.inject(Hub);
    for (const r of http.match('/api/snapshot')) r.flush(snapshot); // the one at the start
    await new Promise((resolve) => setTimeout(resolve));
    const now = Date.now();
    const timer = { id: 1, actuatorId: 'light', roomId: 'grow-1', on: true, setAt: now, dueAt: now + 60_000 };
    hub.snapshot.set({ ...snapshot, timers: [timer] } as never);
    const done = hub.switch('light', false);
    http
      .expectOne('/api/actuators/light/switch')
      .flush({ commandId: 'c', ok: false, error: 'i2c error', value: null, stuck: ['light'] });
    await new Promise((resolve) => setTimeout(resolve));
    http.expectOne('/api/snapshot').flush({ ...snapshot, timers: [] });
    await done;
    expect(hub.snapshot()?.timers).toEqual([]);
    expect(hub.lastError()).toContain('i2c error');
  });

  it('F-104-T02: speaks Italian by default: pump run, timer badge and agent line', async () => {
    localStorage.removeItem('grover.lang');
    await TestBed.configureTestingModule({
      imports: [RoomCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const firstSwitch = snapshot.actuators.find((a) => a.kind === 'light')!;
    const now = Date.now();
    const snap = {
      ...snapshot,
      timers: [
        {
          id: 1,
          actuatorId: firstSwitch.id,
          roomId: snapshot.rooms[0]!.id,
          on: false,
          setAt: now,
          dueAt: now + 90 * 60_000,
        },
      ],
    };
    const fixture = TestBed.createComponent(RoomCard);
    fixture.componentRef.setInput('room', snap.rooms[0]);
    fixture.detectChanges();
    for (const r of http.match('/api/snapshot')) r.flush(snap);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set(snap as never);
    hub.connected.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const pumps = el.querySelector('section[aria-label=Pompe]')!;
    expect(pumps).not.toBeNull();
    expect([...pumps.querySelectorAll('button')].some((b) => b.textContent!.trim() === 'Avvia')).toBe(true);
    expect(el.querySelector(`[data-testid="timer-${firstSwitch.id}"]`)!.textContent).toContain('1 h 30 min rimanenti');
    expect(el.textContent).not.toContain(' min left');
    expect(el.textContent).toContain('Agente pi-1 online');
  });
});
