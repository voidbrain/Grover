import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormField, form, max, min, pattern, required, submit } from '@angular/forms/signals';
import { Actuator, type Pot } from '@grover/contracts';
import { isPump } from '@grover/contracts/kinds';
import { BxButton } from '@voidbrain/bricks/components';
import { Language } from '../language';
import { FieldError } from './field-error';
import { actuatorDraft, issueLines, slugify, toActuator, uniqueId } from './drafts';
import { EditorRun } from './editor-run';
import { ACTUATOR_DRIVERS, actuatorKinds } from './labels';
import { SetupApi } from './setup-api';

@Component({
  selector: 'gr-actuator-editor',
  imports: [BxButton, FormField, FieldError],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('ae.new') : lang.t('ae.edit', { name: actuator()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('setup.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('ae.kind') }}
          <select [formField]="f.kind" (change)="syncDriver()">
            @for (k of kinds; track k.id) {
              <option [value]="k.id">{{ lang.t(k.label) }}</option>
            }
          </select>
        </label>
        <label class="field">
          {{ lang.t('ae.where') }}
          <select [formField]="f.potId">
            <option value="">{{ lang.t('ae.whereTent') }}</option>
            @for (p of pots(); track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
          </select>
        </label>
        <label class="field check"><input type="checkbox" [formField]="f.enabled" /> {{ lang.t('setup.enabled') }}</label>

        <label class="field">
          {{ lang.t('ae.wiring') }}
          <select [formField]="f.driver">
            @for (d of drivers; track d.id) {
              @if (d.id !== 'l298n' || pump()) {
                <option [value]="d.id">{{ lang.t(d.label) }}</option>
              }
            }
          </select>
        </label>
        @if (model().driver === 'mcp23017' || model().driver === 'l298n') {
          <label class="field">
            {{ lang.t('ae.i2cBus') }}
            <input type="number" [formField]="f.i2cBus" />
          </label>
          <label class="field">
            {{ lang.t('ae.i2cAddress') }}
            <input type="text" [formField]="f.i2cAddress" />
            <gr-field-error [state]="f.i2cAddress()" />
          </label>
        }
        @if (model().driver === 'l298n') {
          <label class="field">
            {{ lang.t('ae.in1') }}
            <input type="number" [formField]="f.pin" />
            <gr-field-error [state]="f.pin()" />
          </label>
          <label class="field">
            {{ lang.t('ae.in2') }}
            <input type="number" [formField]="f.in2" />
            <span class="hint">{{ lang.t('ae.in2Hint') }}</span>
            <gr-field-error [state]="f.in2()" />
          </label>
          <label class="field">
            {{ lang.t('ae.en') }}
            <input type="text" inputmode="numeric" [formField]="f.enable" />
            <span class="hint">{{ lang.t('ae.enHint') }}</span>
            <gr-field-error [state]="f.enable()" />
          </label>
        } @else if (model().driver !== 'mock') {
          <label class="field">
            {{ lang.t(model().driver === 'gpio' ? 'ae.gpioPin' : 'ae.expanderPin') }}
            <input type="number" [formField]="f.pin" />
            <gr-field-error [state]="f.pin()" />
          </label>
          <label class="field check"
            ><input type="checkbox" [formField]="f.activeLow" /> {{ lang.t('ae.activeLow') }}</label
          >
        }

        @if (pump()) {
          <label class="field">
            {{ lang.t('ae.maxRun') }}
            <input type="number" step="1" [formField]="f.maxRunSeconds" />
            <span class="hint">{{ lang.t('ae.maxRunHint') }}</span>
            <gr-field-error [state]="f.maxRunSeconds()" />
          </label>
          <label class="field">
            {{ lang.t('ae.flow') }}
            <input type="number" step="0.01" [formField]="f.mlPerSecond" />
            <span class="hint">{{ lang.t('ae.flowHint') }}</span>
            <gr-field-error [state]="f.mlPerSecond()" />
          </label>
        }
      </div>
      @if (isNew() && model().name) {
        <p class="hint">{{ lang.t('ae.id', { id: newId() }) }}</p>
      }
      @if (errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
      <div class="form-actions">
        <bx-button variant="primary" type="submit" [disabled]="busy()">{{ lang.t('setup.save') }}</bx-button>
        <bx-button variant="ghost" (pressed)="done.emit()">{{ lang.t('setup.cancel') }}</bx-button>
        <span class="spacer"></span>
        @if (!isNew()) {
          <bx-button variant="danger" [disabled]="busy()" (pressed)="remove()">{{ lang.t('setup.delete') }}</bx-button>
        }
      </div>
    </form>
  `,
})
export class ActuatorEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly roomId = input.required<string>();
  readonly actuator = input<Actuator | null>(null);
  readonly pots = input<readonly Pot[]>([]);
  readonly takenIds = input<readonly string[]>([]);
  readonly done = output<void>();

  protected readonly kinds = actuatorKinds;
  protected readonly drivers = ACTUATOR_DRIVERS;
  protected readonly isNew = computed(() => !this.actuator());
  protected readonly model = linkedSignal(() => actuatorDraft(this.actuator() ?? undefined));
  protected readonly pump = computed(() => isPump(this.model().kind));
  /** An L298N drives pumps only: a pump changed to a switch goes back to a relay pin on the same expander. */
  protected syncDriver(): void {
    if (!isPump(this.model().kind) && this.model().driver === 'l298n')
      this.model.update((d) => ({ ...d, driver: 'mcp23017' }));
  }
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'ae.vName' });
    pattern(p.i2cAddress, /^(0x[0-9a-fA-F]{1,2}|\d{1,3})$/, { message: 'ae.vAddress' });
    min(p.i2cBus, 0, { message: 'ae.vBus' });
    min(p.pin, 0, { message: 'ae.vPin' });
    max(p.pin, 40, { message: 'ae.vPin' });
    min(p.maxRunSeconds, 1, { message: 'ae.vMin1' });
    max(p.maxRunSeconds, 600, { message: 'ae.vMax600' });
    min(p.mlPerSecond, 0, { message: 'ae.vNotNegative' });
    min(p.in2, 0, { message: 'ae.vIn2' });
    max(p.in2, 15, { message: 'ae.vIn2' });
    pattern(p.enable, /^(\s*|[0-9]|1[0-5])$/, { message: 'ae.vEnable' });
  });
  protected readonly newId = computed(() => uniqueId(slugify(this.model().name), this.takenIds()));
  protected readonly state = new EditorRun();
  protected readonly errors = this.state.errors;
  protected readonly busy = this.state.busy;

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const draft = { ...this.model(), id: this.isNew() ? this.newId() : this.model().id };
      const parsed = Actuator.safeParse(toActuator(draft, this.roomId(), this.pump()));
      if (!parsed.success) return void this.errors.set(issueLines(parsed.error.issues));
      await this.state.run(
        () => this.api.put('actuators', parsed.data),
        () => this.done.emit(),
      );
    });
  }

  protected async remove(): Promise<void> {
    const a = this.actuator();
    if (a && confirm(this.lang.t('ae.deleteAsk', { name: a.name })))
      await this.state.run(
        () => this.api.remove('actuators', a.id),
        () => this.done.emit(),
      );
  }
}
