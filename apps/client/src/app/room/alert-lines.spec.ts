import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Dashboard } from '../dashboard';
import { Hub } from '../hub';
import { snapshot } from '../testing/rig-snapshot';

const alert = (roomId: string, code: string, agent = 'pi-9') => ({
  key: `agent:${agent}`,
  roomId,
  potId: null,
  level: 'bad',
  message: 'from the hub',
  since: Date.now(),
  text: { code, params: { agent, tent: 'Old tent' } },
});

/** An agent that lost its tent (B-043): its warning shows wherever the tent is, and Stop all works without the agent. */
describe('AlertLines', () => {
  afterEach(() => localStorage.removeItem('grover.lang'));

  async function dashboard(lang: string, alerts: object[], agents: object[] = snapshot.agents) {
    localStorage.setItem('grover.lang', lang);
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Dashboard);
    const hub = TestBed.inject(Hub);
    hub.snapshot.set({ ...snapshot, alerts, agents } as never);
    hub.connected.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === text);
    return { http, el, button };
  }

  for (const [lang, words, dismiss] of [
    ['it', 'potrebbe essere ancora in funzione', 'Chiudi'],
    ['en', 'it may still be running', 'Dismiss'],
  ] as const)
    it(`shows the warning of a tent that is gone and dismisses it (${lang})`, async () => {
      const { http, el, button } = await dashboard(lang, [alert('gone', 'alert.agentMayRun')]);
      expect(el.querySelectorAll('gr-alert-lines li').length).toBe(1);
      expect(el.textContent).toContain(words);
      button(dismiss)!.click();
      expect(http.expectOne('/api/agents/pi-9/warning').request.method).toBe('DELETE');
    });

  const stuck = (code: string) => ({
    ...alert('gone', code),
    key: 'stuck:fan-9',
    text: { code, params: { actuator: 'Old fan' } },
  });

  for (const [lang, words, dismiss] of [
    ['it', 'controllare sul posto', 'Chiudi'],
    ['en', 'check it in the tent', 'Dismiss'],
  ] as const)
    it(`says what to check of an output that is gone with its agent, and dismisses it (B-054, ${lang})`, async () => {
      const { http, el, button } = await dashboard(lang, [stuck('alert.stuckGone')]);
      expect(el.querySelector('gr-alert-lines li')?.textContent?.toLowerCase()).toContain(words);
      button(dismiss)!.click();
      expect(http.expectOne('/api/actuators/fan-9/warning').request.method).toBe('DELETE');
    });

  it('shows an output that may still be on after its tent is gone, without a dismissal while its agent exists', async () => {
    const { el, button } = await dashboard('en', [stuck('alert.stuckOn')]);
    expect(el.querySelectorAll('gr-alert-lines li').length).toBe(1);
    expect(button('Dismiss')).toBeUndefined();
  });

  it('offers no dismissal of a refused key, and shows a tent’s own alert once', async () => {
    const { el, button } = await dashboard('en', [
      alert('none', 'alert.agentRefused'),
      alert('grow-1', 'alert.agentOffline', 'pi-1'),
    ]);
    expect(el.querySelectorAll('gr-alert-lines li').length).toBe(2);
    expect(button('Dismiss')).toBeUndefined();
  });

  it('keeps Stop all available while the tent’s agent is offline', async () => {
    const { http, button } = await dashboard('en', [], [{ ...snapshot.agents[0], online: false }]);
    expect(button('Stop all')!.disabled).toBe(false);
    button('Stop all')!.click();
    http.expectOne('/api/rooms/grow-1/stop');
  });
});
