import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PlantReport, PlantReportRange } from '@grover/contracts';
import { PROBE_KINDS, doseTank, isPlantClosed, lineage, tankColour } from '@grover/contracts/kinds';
import {
  BxLineChart,
  BxStackedBarChart,
  type ChartTone,
  type LineChartBand,
  type LineChartMarker,
  type StackedBarSeries,
  linearDomain,
} from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import type { MessageKey } from '../i18n';
import { Language } from '../language';
import { dosesPerDay } from './plant-charts';

const RANGES: { id: PlantReportRange; label: MessageKey }[] = [
  { id: 'day', label: 'plant.today' },
  { id: 'week', label: 'plant.week' },
  { id: 'month', label: 'plant.month' },
  { id: 'all', label: 'plant.all' },
];

/** One fixed tone (and so pattern order) per dose tank, whichever tanks a range shows. */
const DOSE_TONES: Record<string, ChartTone> = {
  grow: 'green',
  micro: 'blue',
  bloom: 'orange',
  ripen: 'warn',
  phDown: 'info',
};

/**
 * Whole-day entries share one instant (the day's start): this orders them within the day, in the order they happen.
 * A phase entry follows the action that started it; a harvest or an end comes last.
 */
const DAY_ORDER = { placed: 0, bloom: 1, flush: 2, phase: 3, harvest: 4, ended: 4 };

const MARKER_TITLES = {
  placed: 'plant.mPlaced',
  bloom: 'plant.mBloom',
  flush: 'plant.mFlush',
  harvest: 'plant.mHarvest',
  ended: 'plant.mEnded',
} as const satisfies Record<string, MessageKey>;

/** Whole days from one calendar date (YYYY-MM-DD) to another, whatever the browser's time zone. */
const daysFrom = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

interface LogLine {
  at: number;
  /** For whole-day events: the grow's date (the hub's days, not the browser's). */
  day?: string;
  what: string;
  detail: string;
  /** Order within one instant (`DAY_ORDER`); feeds have their own time. */
  order?: number;
}

/** A plant's page (F-014): who it is, how its pot held over its time in the tent, what it was given. */
@Component({
  selector: 'gr-plant-page',
  imports: [RouterLink, DecimalPipe, PercentPipe, BxLineChart, BxStackedBarChart],
  templateUrl: './plant-page.html',
  styleUrl: './plant-page.scss',
})
export class PlantPage {
  private readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
  readonly id = input.required<string>();
  /** A closed (harvested or ended) plant's "today" is its last day in the tent. */
  protected readonly ranges = computed(() => {
    const p = this.plant();
    const closed = !!p && isPlantClosed(p);
    return RANGES.map((r) => ({ id: r.id, label: this.lang.t(closed && r.id === 'day' ? 'plant.lastDay' : r.label) }));
  });
  protected readonly range = signal<PlantReportRange>('all');

  private readonly snap = this.hub.snapshot;
  protected readonly plant = computed(() => this.snap()?.plants.find((p) => p.id === this.id()) ?? null);
  protected readonly header = computed(() => {
    const p = this.plant();
    const snap = this.snap();
    if (!p || !snap) return null;
    const strain = snap.strains.find((s) => s.id === p.strainId);
    const breeder = snap.breeders.find((b) => b.id === (p.breederId ?? strain?.breederId));
    const mothers = lineage(p.id, snap.plants).map((m) => m.name);
    const t = (key: MessageKey, params?: Record<string, string | number>) => this.lang.t(key, params);
    return {
      facts: [
        strain?.name,
        breeder?.name,
        strain?.sativaPercent != null
          ? t('gen.sativa', { s: Math.round(strain.sativaPercent), i: 100 - Math.round(strain.sativaPercent) })
          : null,
        strain?.thcPercent != null ? t('plant.thc', { n: this.lang.num(strain.thcPercent) }) : null,
      ]
        .filter(Boolean)
        .join(' · '),
      origin: mothers.length
        ? t('plant.origin', { generation: this.lang.generation(p.generation), mothers: mothers.join(' ← ') })
        : this.lang.generation(p.generation),
      pot: snap.pots.find((x) => x.id === p.potId)?.name ?? null,
      dates: [
        [t('plant.dStarted'), p.startedOn],
        [t('plant.mPlaced'), p.placedOn],
        [t('plant.dBloom'), p.bloomOn],
        [t('plant.dFlush'), p.flushOn],
        [t('plant.mHarvest'), p.harvestedOn],
        [t('plant.mEnded'), p.endedOn],
      ]
        .filter((d): d is [string, string] => !!d[1])
        .map(([label, day]) => [label, this.lang.day(day)] as const),
    };
  });

  /** What, in the plant's record, changes its report (a stable string: snapshots arrive often). */
  private readonly plantKey = computed(() => {
    const p = this.plant();
    return p ? [p.potId, p.placedOn, p.bloomOn, p.flushOn, p.harvestedOn, p.endedOn, p.yieldGrams].join('|') : null;
  });

  /** Its pot's feeds and their states: a new feed or one finishing reloads the report. */
  private readonly feedsKey = computed(() => {
    const potId = this.plant()?.potId;
    return (this.snap()?.feeds ?? [])
      .filter((f) => f.potId === potId)
      .map((f) => `${f.feedId}:${f.state}`)
      .join(',');
  });

  protected readonly report = resource({
    params: () => ({
      id: this.id(),
      range: this.range(),
      // Reload when the pot gets news: a feed, or a plant change.
      feeds: this.feedsKey(),
      plant: this.plantKey(),
    }),
    loader: ({ params }) => this.hub.plantReport(params.id, params.range),
  });

  protected readonly current = computed(() => {
    const r = this.report.value();
    const p = this.plant();
    if (!r || (p && isPlantClosed(p))) return null;
    const span = r.timeline.at(-1);
    return span ? this.lang.t('plant.phaseDay', { name: span.name, day: daysFrom(span.from, r.to) + 1 }) : null;
  });

  /** The readings charts: x in real instants; the template's `timeZone="local"` makes bricks label local time. */
  protected readonly charts = computed(() => {
    const r = this.report.value();
    if (!r) return [];
    const kinds = this.snap()?.probeKinds;
    const domain: [number, number] = [r.fromMs, r.toMs];
    const bands = (pick: (s: PlantReport['timeline'][number]) => { min: number; max: number }): LineChartBand[] =>
      r.timeline.map((s) => ({ from: s.fromMs, to: s.toMs, ...pick(s) }));
    const markers: LineChartMarker[] = r.markers.map((m) =>
      m.kind === 'feed'
        ? { at: m.at, label: this.lang.t('plant.feed', { state: this.lang.t(`feedState.${m.state}`) }) }
        : { at: m.at, label: `${this.lang.t(MARKER_TITLES[m.kind])} ${this.lang.day(m.day)}` },
    );
    const chart = (
      title: string,
      unit: string,
      points: { at: number; value: number }[],
      b: LineChartBand[],
      lowest: number,
    ) => {
      // The y axis as bricks pads it, but never below what the probe can read (B-021: no negative EC).
      const [lo, hi] = linearDomain([...points.map((p) => p.value), ...b.flatMap((x) => [x.min, x.max])], {
        padRatio: 0.08,
      });
      return {
        title,
        unit,
        series: [{ name: title, points: points.map((p) => ({ x: p.at, y: p.value, label: this.lang.stamp(p.at) })) }],
        bands: b,
        markers,
        domain,
        domainY: [Math.max(lowest, lo), hi] as const,
      };
    };
    return [
      chart(
        this.lang.t('plant.level'),
        kinds?.water_level.unit ?? 'cm',
        r.series.level,
        bands((s) => s.waterLevel),
        PROBE_KINDS.water_level.min,
      ),
      chart(
        'EC',
        kinds?.ec.unit ?? 'mS/cm',
        r.series.ec,
        bands((s) => s.ec),
        PROBE_KINDS.ec.min,
      ),
      chart(
        'pH',
        kinds?.ph.unit ?? 'pH',
        r.series.ph,
        bands((s) => s.ph),
        PROBE_KINDS.ph.min,
      ),
      chart(
        this.lang.t('plant.waterTemp'),
        kinds?.water_temperature.unit ?? '°C',
        r.series.waterTemp,
        bands((s) => s.waterTemp),
        PROBE_KINDS.water_temperature.min,
      ),
    ];
  });

  /** mL per tank per local day, from the finished feeds in the chosen range (F-029-T02). */
  protected readonly perDay = computed(() => {
    const r = this.report.value();
    if (!r) return null;
    const { days, tanks } = dosesPerDay(r.feeds, r.fromMs, r.toMs, this.lang.lang());
    const series: StackedBarSeries[] = tanks.map((t) => ({
      name: this.doseTitle(t.key),
      values: t.values,
      tone: DOSE_TONES[t.key],
    }));
    return { days, series };
  });

  /** A tank's name by the feed key it left (`grow`, `phDown`…). */
  private doseTitle(key: string): string {
    const role = doseTank(key);
    return role ? this.lang.tank(role) : key;
  }

  /** The tent of the plant's pot: its nutrient colours colour the dose bars (F-017). */
  private readonly potRoom = computed(() => {
    const potId = this.report.value()?.potId;
    const roomId = this.snap()?.pots?.find((p) => p.id === potId)?.roomId;
    return this.snap()?.rooms?.find((r) => r.id === roomId) ?? null;
  });

  protected readonly doses = computed(() => {
    const ml = this.report.value()?.stats.nutrientMl ?? {};
    const rows = Object.entries(ml)
      .filter(([, v]) => v > 0)
      .map(([tank, v]) => {
        const role = doseTank(tank);
        return { tank: this.doseTitle(tank), ml: v, colour: role ? tankColour(this.potRoom() ?? {}, role) : null };
      });
    const most = Math.max(1, ...rows.map((r) => r.ml));
    return rows.map((r) => ({ ...r, share: r.ml / most }));
  });

  protected readonly log = computed((): LogLine[] => {
    const r = this.report.value();
    if (!r) return [];
    const lines: LogLine[] = [];
    for (const f of r.feeds) {
      const ml = Object.values(f.ml ?? {}).reduce((a, v) => a + v, 0);
      const n = (v: number) => this.lang.num(v);
      const ec = f.ecBefore !== null ? `EC ${n(f.ecBefore)}${f.ecAfter !== null ? ` → ${n(f.ecAfter)}` : ''}` : null;
      const ph = f.phBefore !== null ? `pH ${n(f.phBefore)}${f.phAfter !== null ? ` → ${n(f.phAfter)}` : ''}` : null;
      const given = f.batchLiters !== null ? `${n(f.batchLiters)} L, ${n(Math.round(ml * 10) / 10)} mL` : null;
      lines.push({
        at: f.requestedAt,
        what: this.lang.t('plant.feedLine', { state: this.lang.t(`feedState.${f.state}`) }),
        detail: [given, ec, ph, f.state === 'done' ? null : f.message].filter(Boolean).join(' · '),
      });
    }
    for (const s of r.timeline)
      lines.push({
        at: s.fromMs,
        day: s.from,
        what: this.lang.t('plant.phase', { name: s.name }),
        detail: '',
        order: DAY_ORDER.phase,
      });
    for (const m of r.markers)
      if (m.kind !== 'feed')
        lines.push({
          at: m.at,
          day: m.day,
          what: this.lang.t(MARKER_TITLES[m.kind]),
          detail: '',
          order: DAY_ORDER[m.kind],
        });
    return lines.sort((a, b) => b.at - a.at || (b.order ?? 0) - (a.order ?? 0));
  });
}
