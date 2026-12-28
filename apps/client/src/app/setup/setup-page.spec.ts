import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from '../hub';
import { Language } from '../language';
import { snapshot } from '../testing/rig-snapshot';
import { SetupPage } from './setup-page';

/** The setup overview reads every word from the messages and follows the language (F-104-T04). */
describe('SetupPage', () => {
  async function render(
    lang: 'it' | 'en',
  ): Promise<{ el: HTMLElement; fixture: ReturnType<typeof TestBed.createComponent<SetupPage>> }> {
    localStorage.removeItem('grover.snapshot');
    localStorage.setItem('grover.lang', lang);
    await TestBed.configureTestingModule({
      imports: [SetupPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    TestBed.inject(Hub).snapshot.set({
      ...snapshot,
      calendars: [{ id: 'std', name: 'Standard', phases: [{ days: 14 }, { days: 28 }] }],
      strains: [{ id: 's' }],
      breeders: [],
    } as never);
    const fixture = TestBed.createComponent(SetupPage);
    fixture.detectChanges();
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }
  const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ');

  it('reads Italian by default', async () => {
    const { el } = await render('it');
    const t = text(el);
    for (const word of [
      'Impostazioni',
      'Stanze',
      'Aggiungi stanza',
      'Pompe e interruttori',
      'Piante e varietà',
      '1 in crescita, 1 varietà, 0 breeder.',
      'Calendari di coltivazione',
      '2 fasi · 42 giorni',
      'Agenti',
      'online',
      'Nuovo token',
      'Registra',
    ])
      expect(t, word).toContain(word);
    for (const word of ['Rooms', 'Add room', 'Agents', 'growing', 'phases', 'New token', 'Register'])
      expect(t, word).not.toContain(word);
    expect(el.querySelector('form')!.getAttribute('aria-label')).toBe('Registra un agente');
  });

  it('reads English when chosen, and shows a refused id in the language', async () => {
    const { el, fixture } = await render('en');
    expect(text(el)).toContain('1 growing, 1 strains, 0 breeders.');
    expect(text(el)).toContain('2 phases · 42 days');
    const input = el.querySelector<HTMLInputElement>('input[type=text]')!;
    input.value = 'Bad Id';
    input.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(el)).toContain('Lowercase letters, digits, - and _');
    TestBed.inject(Language).set('it');
    fixture.detectChanges();
    expect(text(el)).toContain('Lettere minuscole, cifre, - e _');
  });

  it('has the Notifications control (F-008-T07); a browser without push says so instead of offering it', async () => {
    const { el, fixture } = await render('it');
    await fixture.whenStable();
    fixture.detectChanges();
    const section = el.querySelector('section[aria-labelledby="push-title"]')!;
    expect(text(section as HTMLElement)).toContain('Notifiche');
    expect(text(section as HTMLElement)).toContain('Questo browser non riceve notifiche ad app chiusa.');
    expect(section.querySelector('button')).toBeNull();
  });

  for (const [lang, remove, words] of [
    ['it', 'Rimuovi', 'È l’ultimo agente'],
    ['en', 'Remove', 'It is the last agent'],
  ] as const)
    it(`says that the last agent may run on before removing it, and only for the last (B-043, ${lang})`, async () => {
      const { el, fixture } = await render(lang);
      const asked: string[] = [];
      const original = globalThis.confirm;
      globalThis.confirm = (m) => (asked.push(String(m)), false);
      try {
        const click = () => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === remove)!.click();
        click();
        const hub = TestBed.inject(Hub);
        const snap = hub.snapshot()!;
        hub.snapshot.set({ ...snap, agents: [...snap.agents, { ...snap.agents[0]!, agentId: 'pi-2', roomId: null }] });
        fixture.detectChanges();
        click();
      } finally {
        globalThis.confirm = original;
      }
      expect(asked[0]).toContain(words);
      expect(asked[1]).not.toContain(words);
    });
});
