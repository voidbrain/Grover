import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from '../hub';
import { Language } from '../language';
import { snapshot } from '../testing/rig-snapshot';
import { RoomSetup } from './room-setup';

/** The room setup page and its tables, in both languages (F-104-T04). */
describe('RoomSetup', () => {
  async function render(lang: 'it' | 'en') {
    localStorage.removeItem('grover.snapshot');
    localStorage.setItem('grover.lang', lang);
    await TestBed.configureTestingModule({
      imports: [RoomSetup],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    TestBed.inject(Hub).snapshot.set({
      ...snapshot,
      calendars: [],
      schedules: [
        {
          id: 'light-window',
          target: { type: 'actuator', actuatorId: 'light' },
          rule: { kind: 'window', from: '06:00', to: '00:00' },
          enabled: true,
          days: [1, 2, 3, 4, 5],
        },
      ],
    } as never);
    const fixture = TestBed.createComponent(RoomSetup);
    fixture.componentRef.setInput('id', 'grow-1');
    fixture.detectChanges();
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }
  const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ');

  it('reads Italian by default: form, tables, wiring, schedules and the editors', async () => {
    const { el, fixture } = await render('it');
    const t = text(el);
    for (const word of [
      '← Impostazioni',
      'Agente (Raspberry Pi)',
      'Calendario di coltivazione',
      'La luce segue',
      'Colori dei nutrienti',
      'Salva stanza',
      'Elimina stanza',
      'Aggiungi vaso',
      'Aggiungi sonda',
      'Aggiungi attuatore',
      'Aggiungi programmazione',
      'Programmazioni',
      'Pompe e interruttori',
      'Collegamento',
      'Simulato',
      'non calibrata',
      'Pompa di alimentazione del vaso (dal serbatoio di miscela)',
      'acceso 06:00–00:00, Lun–Ven',
      'Tenda',
    ])
      expect(t, word).toContain(word);
    for (const word of ['Add pot', 'Name', 'Wiring', 'Schedules', 'Simulated', 'not calibrated', 'Save room', 'Edit'])
      expect(t, word).not.toContain(word);

    const add = [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Aggiungi vaso')!;
    add.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(text(el)).toContain('Nuovo vaso');
    expect(text(el)).toContain('Contiene (litri, pieno)');
    expect(text(el)).toContain('Litri per cm di livello');
  });

  it('shows the room form refusal in the language and follows a switch to English', async () => {
    const { el, fixture } = await render('it');
    const name = el.querySelector<HTMLInputElement>('input[type=text]')!;
    name.value = '';
    name.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(el)).toContain('Dai un nome alla stanza');
    TestBed.inject(Language).set('en');
    fixture.detectChanges();
    expect(text(el)).toContain('Give the room a name');
    expect(text(el)).toContain('on 06:00–00:00, Mon–Fri');
    expect(text(el)).toContain('Save room');
  });

  it('opens the actuator editor in Italian with its kinds and wiring choices', async () => {
    const { el, fixture } = await render('it');
    [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Aggiungi attuatore')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = el.querySelector('gr-actuator-editor')!;
    expect(editor.querySelector('h3')!.textContent).toBe('Nuovo attuatore');
    const kinds = [...editor.querySelectorAll('select')[0]!.querySelectorAll('option')].map((o) =>
      o.textContent!.trim(),
    );
    expect(kinds).toContain('Ventola');
    expect(kinds).toContain('Pompa del nutriente Grow');
    expect(editor.textContent).toContain('La tenda (pompe di rifornimento, luci, ventole)');
    const drivers = [...editor.querySelectorAll('select')[2]!.querySelectorAll('option')].map((o) =>
      o.textContent!.trim(),
    );
    expect(drivers).toEqual(['Simulato', 'Pin GPIO', 'Pin dell’espansore MCP23017', 'Driver motore L298N (pompe)']);
  });
});
