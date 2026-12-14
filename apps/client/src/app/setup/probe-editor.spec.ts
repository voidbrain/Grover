import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Language } from '../language';
import { ProbeEditor } from './probe-editor';

/** The join between a set-up form and the hub API: what the user types becomes the body the hub validates. */
describe('ProbeEditor', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('grover.lang', 'en');
    await TestBed.configureTestingModule({
      imports: [ProbeEditor],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  function type(el: HTMLElement, selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
  }

  it('creates a DS18B20 probe with an id from its name', async () => {
    const fixture = TestBed.createComponent(ProbeEditor);
    fixture.componentRef.setInput('roomId', 'grow-1');
    fixture.componentRef.setInput('takenIds', ['reservoir-temperature']);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    type(el, 'input[type=text]', 'Reservoir temperature');
    // selects: kind, where, wiring (a temperature probe has no tank select)
    const wiring = el.querySelectorAll('select')[2]!;
    wiring.value = 'ds18b20';
    wiring.dispatchEvent(new Event('input'));
    wiring.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    type(el, 'input[placeholder="28-0123456789ab"]', '28-0000075a3b1c');
    await fixture.whenStable();

    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    // the hub's snapshot request from the Hub service, then the save
    for (const r of http.match('/api/snapshot')) r.flush(null);
    const put = http.expectOne('/api/probes/reservoir-temperature-2');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      roomId: 'grow-1',
      potId: null,
      kind: 'water_temperature',
      name: 'Reservoir temperature',
      enabled: true,
      binding: { driver: 'ds18b20', address: '28-0000075a3b1c' },
      tank: null,
      alertBelow: null,
      alertAbove: null,
      calibration: null,
    });
  });

  it('does not send a probe without a name, and says why', async () => {
    const fixture = TestBed.createComponent(ProbeEditor);
    fixture.componentRef.setInput('roomId', 'grow-1');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    for (const r of http.match('/api/snapshot')) r.flush(null);
    http.expectNone((req) => req.method === 'PUT');
    expect(el.textContent).toContain('Give it a name');
  });

  it('reads Italian by default: the form, its choices, wiring hints and the refusal (F-104-T05)', async () => {
    localStorage.removeItem('grover.lang');
    const fixture = TestBed.createComponent(ProbeEditor);
    fixture.componentRef.setInput('roomId', 'grow-1');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const text = () => el.textContent!.replace(/\s+/g, ' ');
    expect(el.querySelector('h3')!.textContent).toBe('Nuova sonda');
    const options = (n: number) =>
      [...el.querySelectorAll('select')[n]!.querySelectorAll('option')].map((o) => o.textContent!.trim());
    expect(options(0)).toContain('Temperatura dell’acqua (°C)');
    expect(options(0)).toContain('Livello dell’acqua (cm)');
    for (const word of ['Misura', 'Dove', 'Collegamento', 'Avvisa sotto', 'Avvisa sopra', 'Salva', 'Annulla'])
      expect(text(), word).toContain(word);
    expect(options(0).length).toBe(5);
    expect(options(1)).toEqual(['La tenda (condivisa)']);
    const wiring = el.querySelectorAll('select')[el.querySelectorAll('select').length - 1]!;
    expect([...wiring.querySelectorAll('option')].map((o) => o.textContent!.trim())).toEqual([
      'Simulato',
      'DS18B20 (temperatura 1-Wire)',
      'ADS1115 (analogico su I²C)',
      'HC-SR04 (non supportato sul Pi)',
    ]);
    wiring.value = 'ads1115';
    wiring.dispatchEvent(new Event('input'));
    wiring.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('Le sonde analogiche indicano volt finché non sono calibrate.');
    expect(text()).toContain('Canale (0–3)');

    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(text()).toContain('Dagli un nome');
    TestBed.inject(Language).set('en');
    fixture.detectChanges();
    expect(text()).toContain('Give it a name');
  });

  it('names the level probe choices by tank in Italian', async () => {
    localStorage.removeItem('grover.lang');
    const fixture = TestBed.createComponent(ProbeEditor);
    fixture.componentRef.setInput('roomId', 'grow-1');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const kind = el.querySelectorAll('select')[0]!;
    kind.value = 'water_level';
    kind.dispatchEvent(new Event('input'));
    kind.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    const tank = [...el.querySelectorAll('select')[1]!.querySelectorAll('option')].map((o) => o.textContent!.trim());
    expect(tank).toEqual([
      'Il suo vaso (o la tenda)',
      'Serbatoio Acqua',
      'Serbatoio Grow',
      'Serbatoio Micro',
      'Serbatoio Bloom',
      'Serbatoio Ripen',
      'Serbatoio pH down',
      'Serbatoio di miscela',
    ]);
  });
});
