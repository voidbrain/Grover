import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormField, form, max, min, pattern, required, submit } from '@angular/forms/signals';
import { Probe, type Pot } from '@grover/contracts';
import { BxButton } from '@voidbrain/bricks/components';
import { Language } from '../language';
import { FieldError } from './field-error';
import { ProbeCalibration } from './probe-calibration';
import { NUMBER_TEXT, issueLines, probeDraft, slugify, toProbe, uniqueId } from './drafts';
import { PROBE_DRIVERS, probeKinds, tankRoles } from './labels';
import { EditorRun } from './editor-run';
import { SetupApi } from './setup-api';
import { Hub } from '../hub';

@Component({
  selector: 'gr-probe-editor',
  imports: [BxButton, FormField, FieldError, ProbeCalibration],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('pr.new') : lang.t('pr.edit', { name: probe()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('pr.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('pr.measures') }}
          <select [formField]="f.kind">
            @for (k of kinds; track k.id) {
              <option [value]="k.id">{{ lang.t(k.label) }} ({{ k.unit }})</option>
            }
          </select>
        </label>
        @if (model().kind === 'water_level') {
          <label class="field">
            {{ lang.t('pr.levelOf') }}
            <select [formField]="f.tank">
              <option value="">{{ lang.t('pr.itsPot') }}</option>
              @for (t of tanks; track t.id) {
                <option [value]="t.id">{{ tankOption(t.id) }}</option>
              }
            </select>
          </label>
        }
        <label class="field">
          {{ lang.t('pr.where') }}
          <select [formField]="f.potId">
            <option value="">{{ lang.t('pr.tentShared') }}</option>
            @for (p of pots(); track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
          </select>
        </label>
        <label class="field check"><input type="checkbox" [formField]="f.enabled" /> {{ lang.t('pr.enabled') }}</label>
        <label class="field">
          {{ lang.t('pr.alertBelow') }}
          <input type="text" inputmode="decimal" [formField]="f.alertBelow" />
          <span class="hint">{{ lang.t(model().tank && model().tank !== 'mix' ? 'pr.alertBelowTank' : 'pr.alertNone') }}</span>
          <gr-field-error [state]="f.alertBelow()" />
        </label>
        <label class="field">
          {{ lang.t('pr.alertAbove') }}
          <input type="text" inputmode="decimal" [formField]="f.alertAbove" />
          <gr-field-error [state]="f.alertAbove()" />
        </label>

        <label class="field">
          {{ lang.t('pr.wiring') }}
          <select [formField]="f.driver">
            @for (d of drivers; track d.id) {
              <option [value]="d.id">{{ lang.t(d.label) }}</option>
            }
          </select>
        </label>
        @switch (model().driver) {
          @case ('ds18b20') {
            <label class="field">
              {{ lang.t('pr.w1Address') }}
              <input type="text" [formField]="f.address" placeholder="28-0123456789ab" />
              <span class="hint">{{ lang.t('pr.w1Hint') }}</span>
              <gr-field-error [state]="f.address()" />
            </label>
          }
          @case ('ads1115') {
            <label class="field">
              {{ lang.t('pr.i2cBus') }}
              <input type="number" [formField]="f.i2cBus" />
            </label>
            <label class="field">
              {{ lang.t('pr.i2cAddress') }}
              <input type="text" [formField]="f.i2cAddress" />
              <gr-field-error [state]="f.i2cAddress()" />
            </label>
            <label class="field">
              {{ lang.t('pr.channel') }}
              <input type="number" [formField]="f.channel" />
              <gr-field-error [state]="f.channel()" />
            </label>
            <p class="hint field wide">{{ lang.t('pr.analogHint') }}</p>
          }
          @case ('hcsr04') {
            <p class="hint field wide">{{ lang.t('pr.hcsr04Hint') }}</p>
          }
        }
      </div>
      @if (!isNew() && rewired()) {
        <p class="hint">{{ lang.t('pr.rewired') }}</p>
      } @else if (!isNew()) {
        <gr-probe-calibration
          [probeId]="probe()!.id"
          [kind]="model().kind"
          [online]="online()"
          [tempProbes]="compensators()"
          [calibration]="model().calibration"
          (calibrationChange)="setCalibration($event)"
        />
      }
      @if (isNew() && model().name) {
        <p class="hint">{{ lang.t('pr.id', { id: newId() }) }}</p>
      }
      @if (errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
      <div class="form-actions">
        <bx-button variant="primary" type="submit" [disabled]="busy()">{{ lang.t('pr.save') }}</bx-button>
        <bx-button variant="ghost" (pressed)="done.emit()">{{ lang.t('pr.cancel') }}</bx-button>
        <span class="spacer"></span>
        @if (!isNew()) {
          <bx-button variant="danger" [disabled]="busy()" (pressed)="remove()">{{ lang.t('pr.delete') }}</bx-button>
        }
      </div>
    </form>
  `,
})
export class ProbeEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly roomId = input.required<string>();
  /** null: a new probe */
  readonly probe = input<Probe | null>(null);
  readonly pots = input<readonly Pot[]>([]);
  readonly takenIds = input<readonly string[]>([]);
  /** Water temperature probes of the tent, for calibration compensation. */
  readonly tempProbes = input<readonly Probe[]>([]);
  readonly done = output<void>();

  protected readonly kinds = probeKinds;
  protected readonly drivers = PROBE_DRIVERS;
  protected readonly tanks = tankRoles;
  protected readonly isNew = computed(() => !this.probe());
  protected readonly model = linkedSignal(() => probeDraft(this.probe() ?? undefined));
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'pr.vName' });
    required(p.address, {
      message: 'pr.vAddress',
      when: ({ valueOf }) => valueOf(p.driver) === 'ds18b20',
    });
    pattern(p.i2cAddress, /^(0x[0-9a-fA-F]{1,2}|\d{1,3})$/, { message: 'pr.vI2c' });
    pattern(p.alertBelow, NUMBER_TEXT, { message: 'pr.vNumber' });
    pattern(p.alertAbove, NUMBER_TEXT, { message: 'pr.vNumber' });
    min(p.i2cBus, 0, { message: 'pr.vBus' });
    min(p.channel, 0, { message: 'pr.vChannel' });
    max(p.channel, 3, { message: 'pr.vChannel' });
  });
  protected readonly newId = computed(() => uniqueId(slugify(this.model().name), this.takenIds()));
  protected readonly state = new EditorRun();
  protected readonly errors = this.state.errors;
  protected readonly busy = this.state.busy;

  private readonly hub = inject(Hub);
  /** Kind or wiring edited since the save: the hub drops the calibration, so it is not offered until saved. */
  protected readonly rewired = computed(() => {
    const p = this.probe();
    if (!p) return false;
    const was = probeDraft(p);
    const now = this.model();
    const keys = ['kind', 'driver', 'address', 'i2cBus', 'i2cAddress', 'channel', 'triggerPin', 'echoPin'] as const;
    return keys.some((k) => was[k] !== now[k]);
  });
  /** Water temperature probes that measure this probe's solution: its pot's, or the tent's shared ones. */
  protected readonly compensators = computed(() =>
    this.tempProbes().filter(
      (t) =>
        t.tank === null && t.id !== this.probe()?.id && (t.potId === null || t.potId === (this.model().potId || null)),
    ),
  );
  protected readonly online = computed(() => {
    const room = this.hub.snapshot()?.rooms.find((r) => r.id === this.roomId());
    return !!room && !!this.hub.agentFor(room)?.online;
  });

  /** "Grow tank" for a supply tank, "Mixing tank" for the mixing one. */
  protected tankOption(role: (typeof tankRoles)[number]['id']): string {
    const name = this.lang.tank(role);
    return role === 'mix' ? name : this.lang.t('pr.supplyTank', { name });
  }

  protected setCalibration(calibration: Probe['calibration']): void {
    this.model.update((d) => ({ ...d, calibration }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const draft = { ...this.model(), id: this.isNew() ? this.newId() : this.model().id };
      const parsed = Probe.safeParse(toProbe(draft, this.roomId()));
      if (!parsed.success) return void this.errors.set(issueLines(parsed.error.issues));
      await this.state.run(
        () => this.api.put('probes', parsed.data),
        () => this.done.emit(),
      );
    });
  }

  protected async remove(): Promise<void> {
    const p = this.probe();
    if (p && confirm(this.lang.t('pr.deleteAsk', { name: p.name })))
      await this.state.run(
        () => this.api.remove('probes', p.id),
        () => this.done.emit(),
      );
  }
}
