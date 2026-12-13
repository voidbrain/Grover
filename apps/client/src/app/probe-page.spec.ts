import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from './hub';
import { ProbePage } from './probe-page';

describe('ProbePage', () => {
  const now = new Date(2026, 10, 27, 14, 0).getTime();

  function setup(readingsList: { at: number; value: number }[] = [], probeExists = true) {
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

  it('renders the bricks line chart with local point labels, target band, stats and data table', async () => {
    const fixture = setup([
      { at: now - 3_600_000, value: 1.4 },
      { at: now, value: 1.6 },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('EC');
    expect(el.querySelector('.stats')?.textContent).toContain('2 readings');
    const figure = el.querySelector('bx-line-chart figure');
    expect(figure).not.toBeNull();
    expect(el.querySelector('bx-line-chart .hint, .hint')?.textContent).toContain("phase's target range");

    const pointButtons = el.querySelectorAll('bx-line-chart [role="button"][aria-label]');
    expect(pointButtons.length).toBe(2);
    expect(pointButtons[1]!.getAttribute('aria-label')).toMatch(/^EC, 2026-11-27 14:00: 1\.6 mS\/cm/);

    const details = el.querySelector('bx-line-chart details');
    expect(details?.textContent).toContain('Data table');
  });

  it('shows the empty message inside bx-line-chart when no readings exist in the range', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('bx-line-chart')?.textContent).toContain('No readings in this range.');
  });

  it('shows Unknown probe when the probe id is missing', async () => {
    const fixture = setup([], false);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Unknown probe.');
  });
});
