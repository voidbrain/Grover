import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { PlantReport } from '@grover/contracts';
import { Hub } from '../hub';
import { Language } from '../language';
import { PlantPage } from './plant-page';

const plant = {
  id: 'nl-g2',
  name: 'NL g2',
  strainId: null,
  breederId: null,
  generation: 2,
  motherId: null,
  potId: 'pot-3',
  medium: 'hydro' as const,
  startedOn: '2026-10-01',
  placedOn: '2026-10-20',
  trimmedOn: null,
  bloomOn: null,
  flushOn: null,
  harvestedOn: null,
  endedOn: null,
  yieldGrams: null,
  notes: '',
};

const report = (over: Partial<PlantReport> = {}): PlantReport => ({
  plantId: 'nl-g2',
  potId: 'pot-3',
  from: '2026-10-20',
  to: '2026-11-24',
  fromMs: Date.parse('2026-10-19T22:00:00Z'),
  toMs: Date.parse('2026-11-24T23:00:00Z'),
  timeline: [
    {
      index: 1,
      name: 'Veg growth',
      from: '2026-10-20',
      to: '2026-11-24',
      ec: { min: 1, max: 1.6 },
      ph: { min: 5.8, max: 6.2 },
      waterLevel: { min: 10, max: 30 },
      waterTemp: { min: 18, max: 22 },
      fromMs: Date.parse('2026-10-19T22:00:00Z'),
      toMs: Date.parse('2026-11-24T23:00:00Z'),
    },
  ],
  series: { level: [], ec: [{ at: Date.parse('2026-11-01T10:00:00'), value: 1.2 }], ph: [], waterTemp: [] },
  markers: [{ kind: 'placed', day: '2026-10-20', at: Date.parse('2026-10-19T22:00:00Z') }],
  stats: {
    daysInTent: 35,
    feeds: 4,
    waterLiters: 6.5,
    nutrientMl: { grow: 12, micro: 6 },
    ecInRange: 0.75,
    phInRange: null,
    yieldGrams: null,
  },
  feeds: [],
  alerts: [],
  ...over,
});

/** Lets the resource's loader issue its request (whenStable would wait for the answer). */
const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
};

/** The plant page against the hub's report: what it shows, and that the range is asked of the hub. */
describe('PlantPage', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.removeItem('grover.lang');
    await TestBed.configureTestingModule({
      imports: [PlantPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Language).set('en');
    snapshot = {
      plants: [plant],
      strains: [],
      breeders: [],
      pots: [{ id: 'pot-3', name: 'Pot 3' }],
      feeds: [],
    };
  });

  let snapshot: object;
  /** The page for nl-g2 with `body` as its report. */
  async function render(body: PlantReport): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(PlantPage);
    fixture.componentRef.setInput('id', 'nl-g2');
    fixture.detectChanges();
    await settle();
    answerSnapshot();
    fixture.detectChanges();
    await settle();
    answerReport('all', body);
    fixture.detectChanges();
    await settle();
    return fixture.nativeElement as HTMLElement;
  }
  /** Answers the report requests for `range` (one before the snapshot arrived, one after). */
  function answerReport(range: string, body: PlantReport): void {
    const reqs = http.match((r) => r.url === '/api/plants/nl-g2/report' && r.params.get('range') === range);
    expect(reqs.length).toBeGreaterThan(0);
    for (const r of reqs) r.flush(body);
    TestBed.tick();
  }
  /** The Hub service asks for a snapshot on start; answer with the test's. */
  function answerSnapshot(): void {
    for (const r of http.match('/api/snapshot')) r.flush(snapshot);
    TestBed.inject(Hub).snapshot.set(snapshot as never);
  }

  it('shows the statistics and doses, and asks the hub for the chosen range', async () => {
    const fixture = TestBed.createComponent(PlantPage);
    fixture.componentRef.setInput('id', 'nl-g2');
    fixture.detectChanges();
    await settle();
    answerSnapshot();
    fixture.detectChanges();
    await settle();
    answerReport('all', report());
    fixture.detectChanges();
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('NL g2');
    expect(text).toContain('2nd cutting');
    expect(text).toContain('in Pot 3');
    const tiles = [...el.querySelectorAll('.tile')].map((t) =>
      [...t.querySelectorAll('span')].map((x) => x.textContent!.trim()).join(' '),
    );
    expect(tiles).toContain('35 days');
    expect(tiles).toContain('75% EC in range');
    expect(tiles).toContain('– pH in range');
    expect(el.querySelectorAll('.doses li').length).toBe(2);
    expect(el.querySelectorAll('bx-line-chart').length).toBe(4);

    const week = [...el.querySelectorAll<HTMLInputElement>('input[name=plant-range]')][1]!;
    week.click();
    fixture.detectChanges();
    await settle();
    answerReport('week', report());
  });

  it('draws the readings as bricks line charts labelled in local time', async () => {
    const el = await render(report());
    const ec = [...el.querySelectorAll('bx-line-chart')].find(
      (c) => c.querySelector('.bx-chart-frame-title')?.textContent === 'EC',
    )!;
    expect(ec.querySelector('[role=button]')!.getAttribute('aria-label')).toBe('EC, 2026-11-01 10:00: 1.2 mS/cm');
    const from = new Date(report().fromMs);
    const day = `${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`;
    expect(ec.querySelector('text.bx-chart-tick:not([text-anchor])')!.textContent!.trim()).toBe(day);
    expect(ec.querySelectorAll('rect.bx-chart-band').length).toBe(1);
    expect(ec.querySelectorAll('line.bx-chart-marker').length).toBe(1);
  });

  it('stacks what the feeds gave per day, and says so when there were none', async () => {
    const given = new Date(2026, 10, 1, 9).getTime();
    const done = {
      feedId: 'f1',
      roomId: 'tent-1',
      potId: 'pot-3',
      source: 'manual' as const,
      state: 'done' as const,
      message: '',
      requestedAt: given,
      finishedAt: given,
      batchLiters: 1.5,
      ml: { water: 1480, grow: 12, micro: 6 },
      ecBefore: null,
      phBefore: null,
      ecAfter: null,
      phAfter: null,
      potLitersBefore: null,
      expectedEc: null,
      expectedPh: null,
    };
    const el = await render(report({ feeds: [done] }));
    const chart = el.querySelector('bx-stacked-bar-chart')!;
    expect(chart.querySelector('.bx-chart-frame-title')!.textContent).toBe('Given per day');
    expect([...chart.querySelectorAll('[role=button]')].map((s) => s.getAttribute('aria-label'))).toEqual([
      'Grow, 11-01: 12 mL (66.7 %)',
      'Micro, 11-01: 6 mL (33.3 %)',
    ]);

    const none = await render(report({ feeds: [] }));
    expect(none.querySelector('bx-stacked-bar-chart')!.textContent).toContain('No feeds in this range.');
  });

  it('says so when the plant has no pot yet', async () => {
    const fixture = TestBed.createComponent(PlantPage);
    fixture.componentRef.setInput('id', 'nl-g2');
    fixture.detectChanges();
    await settle();
    answerSnapshot();
    fixture.detectChanges();
    await settle();
    answerReport('all', report({ potId: null }));
    fixture.detectChanges();
    await settle();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Not placed in a pot yet');
  });

  it('shows Ended (no harvest), grew in pot and Last day for an ended plant (F-031)', async () => {
    snapshot = {
      plants: [{ ...plant, endedOn: '2026-11-20' }],
      strains: [],
      breeders: [],
      pots: [{ id: 'pot-3', name: 'Pot 3' }],
      feeds: [],
    };
    const el = await render(
      report({
        to: '2026-11-20',
        markers: [
          { kind: 'placed', day: '2026-10-20', at: Date.parse('2026-10-19T22:00:00Z') },
          { kind: 'ended', day: '2026-11-20', at: Date.parse('2026-11-19T23:00:00Z') },
        ],
      }),
    );
    expect(el.textContent).toContain('grew in Pot 3');
    expect(el.textContent).toContain('Ended (no harvest)');
    expect(el.textContent).toContain('2026-11-20');
    expect(el.textContent).toContain('Last day');
  });
  it('never draws an axis below zero for a value that cannot be negative (B-021)', async () => {
    const phase = report().timeline[0]!;
    const zero = { min: 0, max: 0.6 };
    const at = Date.parse('2026-11-01T10:00:00');
    const el = await render(
      report({
        timeline: [{ ...phase, name: 'Flush', ec: zero, ph: zero, waterLevel: zero, waterTemp: zero }],
        series: {
          level: [{ at, value: 0.3 }],
          ec: [{ at, value: 0.3 }],
          ph: [{ at, value: 0.3 }],
          waterTemp: [{ at, value: 0.3 }],
        },
      }),
    );
    for (const chart of el.querySelectorAll('bx-line-chart')) {
      // y-axis labels (the x axis's last label, a date, also ends at its anchor)
      const ticks = [...chart.querySelectorAll('text.bx-chart-tick[text-anchor=end]')]
        .map((t) => t.textContent!.trim())
        .filter((t) => /^-?[\d.]+$/.test(t))
        .map(Number);
      expect(ticks.length).toBeGreaterThan(0);
      expect(Math.min(...ticks), chart.querySelector('.bx-chart-frame-title')!.textContent!).toBeGreaterThanOrEqual(0);
    }
  });

  it('lists one day of actions in time order, a phase after the action that started it (B-020)', async () => {
    const day = '2026-11-24';
    const at = Date.parse('2026-11-23T23:00:00Z');
    const phase = report().timeline[0]!;
    const el = await render(
      report({
        timeline: [
          { ...phase, to: '2026-11-23', toMs: at },
          { ...phase, index: 5, name: 'Flush', from: day, fromMs: at },
        ],
        markers: [
          { kind: 'placed', day: '2026-10-20', at: Date.parse('2026-10-19T22:00:00Z') },
          { kind: 'bloom', day, at },
          { kind: 'flush', day, at },
          { kind: 'harvest', day, at },
        ],
      }),
    );
    const lines = [...el.querySelectorAll('.log li')]
      .filter((li) => li.querySelector('time')!.textContent!.trim() === day)
      .map((li) => li.querySelectorAll('span')[0]!.textContent!.trim());
    // Newest first, as across days.
    expect(lines).toEqual(['Harvested', 'Phase: Flush', 'Flush started', 'Switched to bloom']);
  });

  it('reads Italian by default: every label, the numbers and the dates (F-104-T03)', async () => {
    TestBed.inject(Language).set('it');
    snapshot = {
      plants: [{ ...plant, strainId: 's1', endedOn: '2026-11-20' }],
      strains: [{ id: 's1', name: 'Strain', breederId: null, sativaPercent: 60, thcPercent: 18.5 }],
      breeders: [],
      pots: [{ id: 'pot-3', name: 'Pot 3' }],
      feeds: [],
    };
    const given = new Date(2026, 10, 1, 9).getTime();
    const el = await render(
      report({
        to: '2026-11-20',
        stats: { ...report().stats, nutrientMl: { grow: 12.5, micro: 6, phDown: 1 } },
        markers: [
          { kind: 'placed', day: '2026-10-20', at: Date.parse('2026-10-19T22:00:00Z') },
          { kind: 'ended', day: '2026-11-20', at: Date.parse('2026-11-19T23:00:00Z') },
          { kind: 'feed', at: given, state: 'done' },
        ],
        feeds: [
          {
            feedId: 'f1',
            roomId: 'tent-1',
            potId: 'pot-3',
            source: 'manual',
            state: 'done',
            message: '',
            requestedAt: given,
            finishedAt: given,
            batchLiters: 1.5,
            ml: { water: 1480, grow: 12.5, micro: 6, phDown: 1 },
            ecBefore: 1.1,
            phBefore: 6.2,
            ecAfter: 1.4,
            phAfter: 5.9,
            potLitersBefore: null,
            expectedEc: null,
            expectedPh: null,
          },
        ],
      }),
    );
    const text = el.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('← Tutte le stanze');
    expect(text).toContain('Piante');
    expect(text).toContain('60 % sativa / 40 % indica · THC 18,5 %');
    expect(text).toContain('2ª talea');
    expect(text).toContain('era in Pot 3');
    expect(text).toContain('In tenda');
    expect(text).toContain('Terminata (senza raccolto)');
    expect(text).toContain('20/11/2026');
    expect(text).toContain('Il suo vaso');
    expect(text).toContain('Ultimo giorno');
    expect(text).toContain('Dall’inizio');
    const tiles = [...el.querySelectorAll('.tile')].map((t) =>
      [...t.querySelectorAll('span')].map((x) => x.textContent!.trim()).join(' '),
    );
    expect(tiles).toEqual([
      '35 giorni',
      '4 alimentazioni',
      '6,5 L erogati',
      '75% EC in fascia',
      '– pH in fascia',
      '– g raccolti',
    ]);
    expect(el.querySelector('.doses')!.getAttribute('aria-label')).toBe('Nutrienti erogati');
    expect([...el.querySelectorAll('.doses .tank')].map((t) => t.textContent!.trim())).toEqual([
      'Grow',
      'Micro',
      'pH down',
    ]);
    expect(el.querySelector('.doses .ml')!.textContent).toBe('12,5 mL');
    const titles = [...el.querySelectorAll('bx-line-chart .bx-chart-frame-title')].map((t) => t.textContent);
    expect(titles).toEqual(['Livello', 'EC', 'pH', 'Temperatura dell’acqua']);
    const chart = el.querySelector('bx-stacked-bar-chart')!;
    expect(chart.querySelector('.bx-chart-frame-title')!.textContent).toBe('Erogato per giorno');
    expect(chart.textContent).toContain('01/11');
    const log = [...el.querySelectorAll('.log li')].map((li) =>
      [...li.children].map((c) => c.textContent!.trim()).join(' '),
    );
    expect(log).toContain('01/11/2026 09:00 Alimentazione completata 1,5 L, 1499,5 mL · EC 1,1 → 1,4 · pH 6,2 → 5,9');
    expect(log).toContain('20/11/2026 Terminata (senza raccolto)');
    expect(log).toContain('20/10/2026 Fase: Veg growth');
    expect(el.querySelector('#log-h')!.textContent).toBe('Registro');
  });

  it('says it in Italian when there is nothing: no pot, no feeds, unknown plant (F-104-T03)', async () => {
    TestBed.inject(Language).set('it');
    const el = await render(report({ potId: null, timeline: [], markers: [] }));
    expect(el.textContent).toContain('Non ancora in un vaso: niente da misurare.');
    expect(el.textContent).toContain('Ancora niente.');
  });

  it('has no English word left on the page in Italian, and follows a switch back (F-104-T03)', async () => {
    const lang = TestBed.inject(Language);
    lang.set('it');
    const fixture = TestBed.createComponent(PlantPage);
    fixture.componentRef.setInput('id', 'nl-g2');
    fixture.detectChanges();
    await settle();
    answerSnapshot();
    fixture.detectChanges();
    await settle();
    answerReport('all', report());
    fixture.detectChanges();
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    for (const word of ['days', 'feeds', 'given', 'range', 'Its pot', 'Log', 'Nothing yet', 'All rooms', 'Today'])
      expect(el.textContent, word).not.toContain(word);
    lang.set('en');
    fixture.detectChanges();
    expect(el.textContent).toContain('Its pot');
    expect(el.textContent).toContain('35');
    expect(el.querySelector('.tile')!.textContent).toContain('days');
  });
});
