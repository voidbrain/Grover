import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Calibration } from '@grover/contracts';
import { Language } from '../language';
import { ProbeCalibration } from './probe-calibration';

/** Taking calibration points against the hub's raw read (F-004). */
describe('ProbeCalibration', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ProbeCalibration>;
  let el: HTMLElement;

  beforeEach(async () => {
    localStorage.setItem('grover.lang', 'en');
    await TestBed.configureTestingModule({
      imports: [ProbeCalibration],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProbeCalibration);
    fixture.componentRef.setInput('probeId', 'pot-1-ph');
    fixture.componentRef.setInput('kind', 'ph');
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
    for (const r of http.match('/api/snapshot')) r.flush(null);
  });

  const button = (label: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim() === label)!;

  async function takePoint(raw: number, value: string, tempC: number | null = null): Promise<void> {
    button('Read now').click();
    http.expectOne('/api/probes/pot-1-ph/read-raw').flush({ raw, tempC });
    await fixture.whenStable();
    const input = el.querySelector<HTMLInputElement>('input[inputmode=decimal]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    button('Add point').click();
    await fixture.whenStable();
  }

  it('cannot read while the agent is offline', async () => {
    fixture.componentRef.setInput('online', false);
    await fixture.whenStable();
    expect(button('Read now').disabled).toBe(true);
    expect(el.textContent).toContain('The agent is offline');
  });

  it('says one pH buffer is not enough, and is satisfied by two', async () => {
    await takePoint(2.03, '7');
    expect(el.querySelector('[role=alert]')?.textContent).toContain('pH needs two buffers');
    await takePoint(2.53, '4');
    expect(el.querySelector('[role=alert]')).toBeNull();
    const c = fixture.componentInstance.calibration()!;
    expect(c.points.map((p) => p.value)).toEqual([7, 4]);
    expect(c.compensation).toBe('ph');
  });

  it('keeps a compensation chosen before the first point, and drops an impossible temperature', async () => {
    const select = el.querySelector<HTMLSelectElement>('select')!;
    select.value = 'none';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    await takePoint(2.03, '7', -127);
    const c = fixture.componentInstance.calibration() as Calibration;
    expect(c.compensation).toBe('none');
    expect(c.points[0]!.tempC).toBeNull();
  });

  it('reads Italian: guide, buttons, points and the offline note (F-104-T05)', async () => {
    TestBed.inject(Language).set('it');
    fixture.componentRef.setInput('online', false);
    await fixture.whenStable();
    const text = () => el.textContent!.replace(/\s+/g, ' ');
    for (const word of [
      'Calibrazione',
      'Sciacqua la sonda, mettila nel tampone pH 7',
      'Non calibrata: le letture sono usate come le dà la sonda.',
      'Leggi ora',
      'L’agente è offline: niente da leggere.',
      'Compensazione',
      'Temperatura dell’acqua da',
      'Non compensata',
    ])
      expect(text(), word).toContain(word);
    for (const word of ['Calibration', 'Read now', 'Compensation', 'offline: nothing'])
      expect(text(), word).not.toContain(word);
  });

  it('shows the points with Italian numbers and removes one by a labelled button', async () => {
    TestBed.inject(Language).set('it');
    fixture.componentRef.setInput('online', true);
    await fixture.whenStable();
    button('Leggi ora').click();
    http.expectOne('/api/probes/pot-1-ph/read-raw').flush({ raw: 2.0312, tempC: 21.5 });
    await fixture.whenStable();
    const input = el.querySelector<HTMLInputElement>('input[inputmode=decimal]')!;
    input.value = '7';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    button('Aggiungi punto').click();
    await fixture.whenStable();
    const li = el.querySelector('.points li')!;
    expect(li.textContent!.replace(/\s+/g, ' ')).toContain('grezzo 2,0312 → 7');
    expect(li.textContent).toContain('a 21,5 °C');
    expect(li.querySelector('button')!.getAttribute('aria-label')).toBe('Rimuovi il punto 1');
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Non salvabile così:');
  });
});
