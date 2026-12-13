import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BxLineChart, type LineChartBand } from '@voidbrain/bricks/components';
import { targetRange } from './format';
import { Hub } from './hub';
import { localAxis, localStamp } from './plant/plant-charts';

const RANGES = [
  { label: '24 h', ms: 86_400_000 },
  { label: '7 days', ms: 7 * 86_400_000 },
  { label: '30 days', ms: 30 * 86_400_000 },
] as const;

@Component({
  selector: 'gr-probe-page',
  imports: [RouterLink, DecimalPipe, BxLineChart],
  template: `
    <p><a routerLink="/">← All rooms</a></p>
    @if (probe(); as p) {
      <h1>{{ p.name }}</h1>
      <div class="bar">
        <fieldset class="segmented">
          <legend class="sr-only">Time range</legend>
          @for (r of ranges; track r.label; let i = $index) {
            <label [class.selected]="range() === i">
              <input type="radio" name="range" [checked]="range() === i" (change)="range.set(i)" />{{ r.label }}
            </label>
          }
        </fieldset>
        @if (stats(); as s) {
          <p class="stats">
            min {{ s.min | number: '1.0-2' }} · avg {{ s.avg | number: '1.0-2' }} · max {{ s.max | number: '1.0-2' }}
            {{ unit() }} · {{ s.n }} readings
          </p>
        }
      </div>
      @if (readings.isLoading()) {
        <p role="status">Loading…</p>
      } @else if (chart(); as c) {
        <bx-line-chart
          [label]="p.name"
          [unit]="unit()"
          axisMode="time"
          [series]="c.series"
          [bands]="c.bands"
          [domainX]="c.domain"
          xHeader="Time"
          [yHeader]="p.name"
          emptyText="No readings in this range."
        />
        @if (c.bands.length) {
          <p class="hint">Green band: the phase's target range.</p>
        }
      }
    } @else {
      <p>Unknown probe.</p>
    }
  `,
  styles: `
    h1 {
      margin: 0 0 var(--bx-space-3);
      font-size: 1.5rem;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: var(--bx-space-3);
      align-items: center;
      margin-bottom: var(--bx-space-3);
    }
    .stats {
      color: var(--bx-text-muted);
      margin: 0;
      font-size: 0.875rem;
    }
    .hint {
      margin: var(--bx-space-2) 0 0;
    }
  `,
})
export class ProbePage {
  private readonly hub = inject(Hub);
  readonly id = input.required<string>();
  protected readonly ranges = RANGES;
  protected readonly range = signal(0);

  protected readonly probe = computed(() => this.hub.snapshot()?.probes.find((p) => p.id === this.id()) ?? null);
  protected readonly unit = computed(() => {
    const p = this.probe();
    return p ? (this.hub.snapshot()?.probeKinds[p.kind].unit ?? '') : '';
  });
  private readonly target = computed(() => {
    const p = this.probe();
    const room = this.hub.rooms().find((r) => r.id === p?.roomId);
    return p ? targetRange(p.kind, room?.phase?.phase ?? null) : null;
  });

  protected readonly readings = resource({
    params: () => {
      const spanMs = RANGES[this.range()].ms;
      const to = this.hub.latest().get(this.id())?.at ?? Date.now();
      const now = Math.max(Date.now(), to);
      return {
        id: this.id(),
        since: now - spanMs,
        to: now,
        latest: this.hub.latest().get(this.id())?.at,
      };
    },
    loader: ({ params }) => this.hub.readings(params.id, params.since),
  });

  protected readonly stats = computed(() => {
    const rs = this.readings.value() ?? [];
    if (!rs.length) return null;
    const vs = rs.map((r) => r.value);
    return {
      min: Math.min(...vs),
      max: Math.max(...vs),
      avg: vs.reduce((a, b) => a + b, 0) / vs.length,
      n: vs.length,
    };
  });

  protected readonly chart = computed(() => {
    const p = this.probe();
    if (!p) return null;
    const rs = this.readings.value() ?? [];
    const spanMs = RANGES[this.range()].ms;
    const to = Math.max(Date.now(), rs.at(-1)?.at ?? 0);
    const from = Math.min(to - spanMs, rs[0]?.at ?? to - spanMs);
    const domain: [number, number] = [localAxis(from), localAxis(to)];
    const band = this.target();
    const bands: LineChartBand[] = band ? [{ from: domain[0], to: domain[1], min: band.min, max: band.max }] : [];
    return {
      series: [
        {
          name: p.name,
          points: rs.map((r) => ({ x: localAxis(r.at), y: r.value, label: localStamp(r.at) })),
        },
      ],
      bands,
      domain,
    };
  });
}
