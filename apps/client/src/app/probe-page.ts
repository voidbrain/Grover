import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BxAlert, BxLineChart, type LineChartBand } from '@voidbrain/bricks/components';
import { targetRange } from './format';
import { Hub } from './hub';
import { Language } from './language';
import { localAxis, localStamp } from './plant/plant-charts';

const RANGES = [
  { label: 'probe.range24h', ms: 86_400_000 },
  { label: 'probe.range7d', ms: 7 * 86_400_000 },
  { label: 'probe.range30d', ms: 30 * 86_400_000 },
] as const;

@Component({
  selector: 'gr-probe-page',
  imports: [RouterLink, BxAlert, BxLineChart],
  template: `
    <p><a routerLink="/">{{ i18n.t('probe.back') }}</a></p>
    @if (probe(); as p) {
      <h1>{{ p.name }}</h1>
      <div class="bar">
        <fieldset class="segmented">
          <legend class="sr-only">{{ i18n.t('probe.range') }}</legend>
          @for (r of ranges; track r.label; let i = $index) {
            <label [class.selected]="range() === i">
              <input type="radio" name="range" [checked]="range() === i" (change)="range.set(i)" />{{ i18n.t(r.label) }}
            </label>
          }
        </fieldset>
        @if (stats.hasValue() && stats.value(); as s) {
          <p class="stats">
            {{
              i18n.t('probe.stats', {
                min: i18n.num(s.min),
                avg: i18n.num(s.avg),
                max: i18n.num(s.max),
                unit: unit(),
                n: i18n.num(s.n, 0),
              })
            }}
          </p>
        }
      </div>
      @if (readings.error() || stats.error()) {
        <bx-alert tone="danger" announce="assertive">
          {{ i18n.t('probe.loadError') }}
        </bx-alert>
      }
      @if (readings.isLoading()) {
        <p role="status">{{ i18n.t('probe.loading') }}</p>
      } @else if (!readings.error() && chart(); as c) {
        <bx-line-chart
          [label]="p.name"
          [unit]="unit()"
          axisMode="time"
          [series]="c.series"
          [bands]="c.bands"
          [domainX]="c.domain"
          [xHeader]="i18n.t('probe.time')"
          [yHeader]="p.name"
          [emptyText]="i18n.t('probe.empty')"
          [tableLabel]="i18n.t('chart.table')"
          [legendLabel]="i18n.t('chart.legend')"
        />
        @if (c.bands.length) {
          <p class="hint">{{ i18n.t('probe.band') }}</p>
        }
      }
    } @else {
      <p>{{ i18n.t('probe.unknown') }}</p>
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
  protected readonly i18n = inject(Language);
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

  private readonly params = computed(() => {
    const spanMs = RANGES[this.range()].ms;
    const to = this.hub.latest().get(this.id())?.at ?? Date.now();
    const now = Math.max(Date.now(), to);
    return {
      id: this.id(),
      since: now - spanMs,
      to: now,
      latest: this.hub.latest().get(this.id())?.at,
    };
  });

  protected readonly readings = resource({
    params: () => this.params(),
    loader: ({ params }) => this.hub.readings(params.id, params.since),
  });

  /** From the hub over every stored reading: past 5000 the readings above are downsampled (B-028). */
  protected readonly stats = resource({
    params: () => this.params(),
    loader: ({ params }) => this.hub.readingStats(params.id, params.since),
  });

  protected readonly chart = computed(() => {
    const p = this.probe();
    if (!p) return null;
    const rs = this.readings.hasValue() ? this.readings.value() : [];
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
