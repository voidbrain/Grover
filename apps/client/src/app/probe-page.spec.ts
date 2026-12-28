import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from './hub';
import { ProbePage } from './probe-page';

describe('ProbePage', () => {
  const now = new Date(2026, 10, 27, 14, 0).getTime();

  function setup(
    readingsList: { at: number; value: number }[] = [],
    probeExists = true,
    stats: { n: number; min: number; avg: number; max: number } | null = readingsList.length
      ? {
          n: readingsList.length,
          min: Math.min(...readingsList.map((r) => r.value)),
          avg: readingsList.reduce((a, r) => a + r.value, 0) / readingsList.length,
          max: Math.max(...readingsList.map((r) => r.value)),
        }
      : null,
  ) {
    const mockHub = {
      snapshot: signal({
        probes: probeExists ? [{ id: 'ec', name: 'EC', kind: 'ec', roomId: 'tent-1' }] : [],
        probeKinds: { ec: { unit: 'mS/cm' } },
      }),
      rooms: signal([
        {
          id: 'tent-1',
          phase: {
            phase: {
              ec: { min: 1.2, max: 1.8 },
              ph: { min: 5.5, max: 6.2 },
              waterTemp: { min: 18, max: 24 },
              waterLevel: { min: 20, max: 80 },
            },
          },
        },
      ]),
      latest: signal(
        new Map(
          readingsList.length ? [['ec', { at: readingsList.at(-1)!.at, value: readingsList.at(-1)!.value }]] : [],
        ),
      ),
      readings: async () => readingsList,
      readingStats: async () => stats,
    };

    TestBed.configureTestingModule({
      imports: [ProbePage],
      providers: [provideRouter([]), { provide: Hub, useValue: mockHub }],
    });

    const fixture = TestBed.createComponent(ProbePage);
    fixture.componentRef.setInput('id', 'ec');
    fixture.detectChanges();
    return fixture;
  }

  it('is the file that ran before: it leaves English saved, as other client test files do', () => {
    localStorage.setItem('grover.lang', 'en');
  });

  it('renders the bricks line chart with local point labels, target band, stats and data table', async () => {
    const fixture = setup([
      { at: now - 3_600_000, value: 1.4 },
      { at: now, value: 1.6 },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('EC');
    expect(el.querySelector('.stats')?.textContent).toContain('2 letture');
    const figure = el.querySelector('bx-line-chart figure');
    expect(figure).not.toBeNull();
    expect(el.querySelector('bx-line-chart .hint, .hint')?.textContent).toContain('intervallo obiettivo della fase');

    const pointButtons = el.querySelectorAll('bx-line-chart [role="button"][aria-label]');
    expect(pointButtons.length).toBe(2);
    expect(pointButtons[1]!.getAttribute('aria-label')).toMatch(/^EC, 2026-11-27 14:00: 1\.6 mS\/cm/);

    const details = el.querySelector('bx-line-chart details');
    expect(details?.textContent).toContain('Tabella dei dati');
  });

  it('reads the same local wall clock on both sides of a daylight-saving change', async () => {
    // Local 01:30 on the evenings around the last Sunday of October (a clock change in many zones, none in others).
    const before = new Date(2026, 9, 24, 1, 30).getTime();
    const after = new Date(2026, 9, 26, 1, 30).getTime();
    const fixture = setup([
      { at: before, value: 1.4 },
      { at: after, value: 1.6 },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();

    const labels = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('bx-line-chart [role="button"][aria-label]'),
    ];
    expect(labels.map((b) => b.getAttribute('aria-label'))).toEqual([
      'EC, 2026-10-24 01:30: 1.4 mS/cm',
      'EC, 2026-10-26 01:30: 1.6 mS/cm',
    ]);
  });

  it("shows the hub's stats over every stored reading, not the downsampled points (B-028)", async () => {
    const fixture = setup(
      [
        { at: now - 3_600_000, value: 1.4 },
        { at: now, value: 1.6 },
      ],
      true,
      { n: 8641, min: 0.2, avg: 1.5, max: 3.9 },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).querySelector('.stats')?.textContent ?? '';
    expect(text).toContain('min 0,2');
    expect(text).toContain('max 3,9');
    expect(text).toContain('8641 letture');
  });

  for (const failing of ['readings', 'readingStats'] as const) {
    it(`shows an error in plain words, not a broken page, when the ${failing} request fails (B-029)`, async () => {
      const fixture = setup([{ at: now, value: 1.6 }]);
      const hub = TestBed.inject(Hub) as unknown as Record<string, () => Promise<unknown>>;
      hub[failing] = async () => {
        throw new Error('hub unreachable');
      };
      fixture.componentRef.setInput('id', 'ec');
      (fixture.componentInstance as unknown as { range: { set(i: number): void } }).range.set(1);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('h1')?.textContent).toContain('EC');
      expect(el.querySelector('bx-alert')?.textContent).toContain('Impossibile caricare');
    });
  }

  it('shows the empty message inside bx-line-chart when no readings exist in the range', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('bx-line-chart')?.textContent).toContain('Nessuna lettura in questo intervallo.');
  });

  it('shows the unknown-probe text when the probe id is missing', async () => {
    const fixture = setup([], false);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Sonda sconosciuta.');
  });
});
