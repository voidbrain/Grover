import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Actuator, Schedule } from '@grover/contracts';
import { ScheduleEditor } from './schedule-editor';

const light: Actuator = {
  id: 'light',
  roomId: 'grow-1',
  potId: null,
  kind: 'light',
  name: 'Light',
  enabled: true,
  binding: { driver: 'mock' },
  maxRunMs: 0,
  mlPerSecond: null,
};
const schedule: Schedule = {
  id: 'light-window',
  target: { type: 'actuator', actuatorId: 'light' },
  rule: { kind: 'window', from: '06:00', to: '00:00' },
  enabled: true,
  days: null,
};

/** Weekdays in the schedule editor (F-016): the shortcut and what reaches the hub. */
describe('ScheduleEditor', () => {
  beforeEach(() => localStorage.setItem('grover.lang', 'en'));

  it('limits a schedule to the weekend with the shortcut, and refuses no day at all', async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleEditor],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ScheduleEditor);
    fixture.componentRef.setInput('schedule', schedule);
    fixture.componentRef.setInput('actuators', [light]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (label: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!;
    const ticked = () =>
      [...el.querySelectorAll<HTMLInputElement>('.day input')]
        .filter((i) => i.checked)
        .map((i) => i.parentElement!.textContent!.trim());

    expect(ticked()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    button('Weekdays').click();
    await fixture.whenStable();
    for (const day of [...el.querySelectorAll<HTMLInputElement>('.day input')].filter((i) => i.checked)) day.click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Pick at least one day.');
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    http.expectNone('/api/schedules/light-window');
    expect(el.querySelectorAll('[role=alert]').length).toBe(1);

    button('Weekend').click();
    await fixture.whenStable();
    expect(ticked()).toEqual(['Sat', 'Sun']);
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const put = http.expectOne('/api/schedules/light-window');
    expect(put.request.body.days).toEqual([6, 7]);
  });

  it('reads Italian by default: days, groups, buttons and the refusal (F-104-T04)', async () => {
    localStorage.removeItem('grover.lang');
    await TestBed.configureTestingModule({
      imports: [ScheduleEditor],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(ScheduleEditor);
    fixture.componentRef.setInput('schedule', schedule);
    fixture.componentRef.setInput('actuators', [light]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const text = () => el.textContent!.replace(/\s+/g, ' ');
    expect(el.querySelector('h3')!.textContent).toBe('Modifica programmazione');
    expect([...el.querySelectorAll('.day')].map((d) => d.textContent!.trim())).toEqual([
      'Lun',
      'Mar',
      'Mer',
      'Gio',
      'Ven',
      'Sab',
      'Dom',
    ]);
    for (const word of ['Ogni giorno', 'Giorni feriali', 'Fine settimana', 'Tieni acceso tra due orari', 'Annulla'])
      expect(text(), word).toContain(word);
    for (const day of [...el.querySelectorAll<HTMLInputElement>('.day input')]) day.click();
    await fixture.whenStable();
    expect(text()).toContain('Scegli almeno un giorno.');
  });
});
