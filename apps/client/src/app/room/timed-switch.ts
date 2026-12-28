import { Component, computed, inject, input, signal } from '@angular/core';
import type { Actuator } from '@grover/contracts';
import { BxButton } from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import { Language } from '../language';

/**
 * Switches a light, fan or loop to its other state for a number of minutes (B-040); the hub switches it back when the
 * time is up. Never for a pump: pumps only run bounded (`PumpControl`).
 */
@Component({
  selector: 'gr-timed-switch',
  imports: [BxButton],
  template: `
    @if (!valid()) {
      <span class="error" [id]="'dur-error-' + actuator().id" role="status">{{ lang.t('timed.range') }}</span>
    }
    <label class="sr-only" [for]="'dur-' + actuator().id">{{ lang.t('timed.label', { name: actuator().name }) }}</label>
    <input
      [id]="'dur-' + actuator().id"
      type="number"
      min="1"
      max="1440"
      step="1"
      [value]="minutes()"
      [attr.aria-invalid]="!valid()"
      [attr.aria-describedby]="valid() ? null : 'dur-error-' + actuator().id"
      (input)="minutes.set($any($event.target).value)"
    />
    <bx-button variant="ghost" size="sm" [disabled]="!allowed() || !valid()" (pressed)="start()">
      <span class="sr-only">{{ actuator().name }}: </span
      >{{ lang.t(on() ? 'timed.off' : 'timed.on', { m: valid() ? minutes() : '…' }) }}
    </bx-button>
  `,
  styles: `
    :host {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--bx-space-2);
    }
    input {
      width: 5rem;
    }
    .error {
      color: var(--bx-danger);
      font-size: 0.8125rem;
    }
  `,
})
export class TimedSwitch {
  private readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
  readonly actuator = input.required<Actuator>();
  /** The tent allows switching it to its other state now. */
  readonly allowed = input(true);

  /** As typed, so an unusable value stays visible beside its error. */
  protected readonly minutes = signal('60');
  /** The hub's own bounds (`SwitchRequest`). */
  protected readonly valid = computed(() => {
    const n = Number(this.minutes());
    return Number.isInteger(n) && n >= 1 && n <= 1440;
  });
  protected readonly on = computed(() => this.hub.active().has(this.actuator().id));

  protected start(): void {
    void this.hub.switch(this.actuator().id, !this.on(), Number(this.minutes()));
  }
}
