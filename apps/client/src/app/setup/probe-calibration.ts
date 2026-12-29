import { Component, computed, inject, input, model, signal } from '@angular/core';
import type { Calibration, Probe, ProbeKind } from '@grover/contracts';
import { applyCalibration, calibrationProblem, usableTemp } from '@grover/contracts/kinds';
import { BxButton } from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import { Language } from '../language';

/**
 * Calibration of a saved probe (F-004): read the probe raw while it sits in a reference solution, enter the
 * solution's value, add the point. Two points (pH 4 and 7) for pH; one (the calibration solution) for EC.
 * Saved with the probe.
 */
@Component({
  selector: 'gr-probe-calibration',
  imports: [BxButton],
  template: `
    <fieldset class="cal">
      <legend>{{ lang.t('pc.legend') }}</legend>
      <p class="hint">{{ guide() }}</p>
      @if (points().length) {
        <ul class="points">
          @for (p of points(); track $index) {
            <li>
              {{ lang.t('pc.point', { raw: lang.num(p.raw, 4), value: lang.num(p.value, 4) }) }}
              @if (p.tempC !== null) {
                <span class="hint">{{ lang.t('pc.atTemp', { temp: lang.num(p.tempC) }) }}</span>
              }
              <span class="hint">{{ p.takenOn }}</span>
              <bx-button
                variant="ghost"
                size="sm"
                (pressed)="removePoint($index)"
                [ariaLabel]="lang.t('pc.removePoint', { n: $index + 1 })"
              >
                {{ lang.t('pc.remove') }}
              </bx-button>
            </li>
          }
        </ul>
      } @else {
        <p class="hint">{{ lang.t('pc.none') }}</p>
      }
      <div class="row">
        <bx-button variant="ghost" size="sm" [disabled]="reading() || !online()" (pressed)="readNow()">{{
          lang.t('pc.readNow')
        }}</bx-button>
        @if (!online()) {
          <span class="hint">{{ lang.t('pc.offline') }}</span>
        }
        @if (last(); as l) {
          <span>
            {{ lang.t('pc.raw', { raw: lang.num(l.raw, 4) }) }}
            @if (l.tempC !== null) {
              <span class="hint">{{ lang.t('pc.water', { temp: lang.num(l.tempC) }) }}</span>
            }
            @if (calibration(); as c) {
              <span class="hint">{{ lang.t('pc.nowReads', { value: lang.num(preview(l.raw, l.tempC, c), 4) }) }}</span>
            }
          </span>
        }
      </div>
      @if (last()) {
        <div class="row">
          <label class="field">
            {{ lang.t('pc.reference') }}
            <input type="text" inputmode="decimal" [value]="reference()" (input)="reference.set($any($event.target).value)" />
          </label>
          <bx-button variant="primary" size="sm" [disabled]="!canAdd()" (pressed)="addPoint()">{{ lang.t('pc.addPoint') }}</bx-button>
        </div>
      }
      <div class="row">
        @if (kind() === 'ph') {
          <label class="field">
            {{ lang.t('pc.compensation') }}
            <select [value]="compensation()" (change)="setCompensation($any($event.target).value)">
              <option value="ph">{{ lang.t('pc.compPh') }}</option>
              <option value="none">{{ lang.t('pc.compNone') }}</option>
            </select>
          </label>
        } @else if (kind() === 'ec') {
          <span class="hint">{{ lang.t('pc.ecNote') }}</span>
        }
        @if (compensation() !== 'none') {
          <label class="field">
            {{ lang.t('pc.tempFrom') }}
            <select [value]="tempProbeId()" (change)="setTempProbe($any($event.target).value)">
              <option value="">{{ lang.t('pc.notCompensated') }}</option>
              @for (t of tempProbes(); track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
          </label>
        }
      </div>
      @if (problem(); as p) {
        <p class="form-errors" role="alert">{{ lang.t('pc.notSaved', { problem: p }) }}</p>
      }
      @if (error()) {
        <p class="form-errors" role="alert">{{ error() }}</p>
      }
    </fieldset>
  `,
  styles: `
    .cal {
      border: 1px solid var(--bx-border);
      border-radius: var(--bx-radius);
      padding: var(--bx-space-3);
      margin: var(--bx-space-3) 0 0;
      display: grid;
      gap: var(--bx-space-2);
      legend {
        font-size: 0.8125rem;
        color: var(--bx-text-muted);
      }
    }
    .points {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--bx-space-1);
      li {
        display: flex;
        gap: var(--bx-space-2);
        align-items: center;
        font-size: 0.875rem;
      }
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--bx-space-3);
      align-items: end;
    }
  `,
})
export class ProbeCalibration {
  private readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
  readonly probeId = input.required<string>();
  readonly kind = input.required<ProbeKind>();
  /** Whether the tent's agent is online (Read now needs it). */
  readonly online = input(true);
  readonly tempProbes = input<readonly Probe[]>([]);
  readonly calibration = model<Calibration | null>(null);

  /** Choices made before the first point; kept in the calibration once it exists. */
  private readonly pendingCompensation = signal<Calibration['compensation'] | null>(null);
  private readonly pendingTempProbe = signal<string | null | undefined>(undefined);

  protected readonly points = computed(() => this.calibration()?.points ?? []);
  protected readonly compensation = computed<Calibration['compensation']>(
    () =>
      this.calibration()?.compensation ??
      this.pendingCompensation() ??
      (this.kind() === 'ph' ? 'ph' : this.kind() === 'ec' ? 'ec' : 'none'),
  );
  protected readonly tempProbeId = computed(() => {
    const c = this.calibration();
    if (c) return c.tempProbeId ?? '';
    const pending = this.pendingTempProbe();
    return pending === undefined ? (this.tempProbes()[0]?.id ?? '') : (pending ?? '');
  });
  protected readonly last = signal<{ raw: number; tempC: number | null } | null>(null);
  protected readonly reference = signal('');
  protected readonly reading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canAdd = computed(() => this.last() !== null && /^\s*-?\d+(\.\d+)?\s*$/.test(this.reference()));
  /** Why the hub would refuse these points (the same check it runs), or null. */
  protected readonly problem = computed(() => {
    const c = this.calibration();
    return c ? calibrationProblem(c, this.kind()) : null;
  });
  protected readonly guide = computed(() =>
    this.lang.t(this.kind() === 'ph' ? 'pc.guidePh' : this.kind() === 'ec' ? 'pc.guideEc' : 'pc.guideOther'),
  );

  /** What the probe would report for this raw value, with the agent's own maths and compensation. */
  protected preview(raw: number, tempC: number | null, c: Calibration): number {
    return applyCalibration(raw, c, tempC);
  }

  protected async readNow(): Promise<void> {
    this.reading.set(true);
    this.error.set(null);
    try {
      const r = await this.hub.readRaw(this.probeId());
      this.last.set({ raw: r.raw, tempC: usableTemp(r.tempC) ? r.tempC : null });
    } catch (err) {
      const e = err as { error?: { error?: string }; message?: string };
      this.error.set(e.error?.error ?? e.message ?? this.lang.t('pc.readFailed'));
    } finally {
      this.reading.set(false);
    }
  }

  protected addPoint(): void {
    const l = this.last();
    if (!l || !this.canAdd()) return;
    const point = {
      raw: l.raw,
      value: Number(this.reference()),
      tempC: l.tempC,
      takenOn: new Date().toISOString().slice(0, 10),
    };
    const current = this.calibration();
    this.calibration.set({
      points: [...(current?.points ?? []), point].slice(-8),
      compensation: this.compensation(),
      tempProbeId: this.tempProbeId() || null,
      calibratedAt: current?.calibratedAt ?? null,
    });
    this.reference.set('');
  }

  protected removePoint(i: number): void {
    const c = this.calibration();
    if (!c) return;
    const points = c.points.filter((_, j) => j !== i);
    if (!points.length) {
      // Keep the choices for the next first point.
      this.pendingCompensation.set(c.compensation);
      this.pendingTempProbe.set(c.tempProbeId);
    }
    this.calibration.set(points.length ? { ...c, points } : null);
  }

  protected setCompensation(value: Calibration['compensation']): void {
    const c = this.calibration();
    if (c) this.calibration.set({ ...c, compensation: value });
    else this.pendingCompensation.set(value);
  }

  protected setTempProbe(id: string): void {
    const c = this.calibration();
    if (c) this.calibration.set({ ...c, tempProbeId: id || null });
    else this.pendingTempProbe.set(id || null);
  }
}
