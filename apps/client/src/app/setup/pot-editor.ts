import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormField, form, min, required, submit } from '@angular/forms/signals';
import { Pot } from '@grover/contracts';
import { BxButton } from '@voidbrain/bricks/components';
import { Language } from '../language';
import { FieldError } from './field-error';
import { issueLines, potDraft, slugify, toPot, uniqueId } from './drafts';
import { EditorRun } from './editor-run';
import { SetupApi } from './setup-api';

@Component({
  selector: 'gr-pot-editor',
  imports: [BxButton, FormField, FieldError],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('pe.new') : lang.t('pe.edit', { name: pot()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('setup.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('pe.holds') }}
          <input type="number" step="0.5" [formField]="f.liters" />
          <gr-field-error [state]="f.liters()" />
        </label>
        <label class="field">
          {{ lang.t('pe.feedLiters') }}
          <input type="number" step="0.1" [formField]="f.feedLiters" />
          <span class="hint">{{ lang.t('pe.feedHint') }}</span>
          <gr-field-error [state]="f.feedLiters()" />
        </label>
        <label class="field">
          {{ lang.t('pe.perCm') }}
          <input type="number" step="0.01" [formField]="f.litersPerCm" />
          <span class="hint">{{ lang.t('pe.perCmHint') }}</span>
          <gr-field-error [state]="f.litersPerCm()" />
        </label>
      </div>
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
export class PotEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly roomId = input.required<string>();
  readonly pot = input<Pot | null>(null);
  readonly takenIds = input<readonly string[]>([]);
  readonly done = output<void>();

  protected readonly isNew = computed(() => !this.pot());
  protected readonly model = linkedSignal(() => potDraft(this.pot() ?? undefined));
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'pe.vName' });
    min(p.liters, 0.1, { message: 'pe.vMore0' });
    min(p.feedLiters, 0.1, { message: 'pe.vMore0' });
    min(p.litersPerCm, 0, { message: 'pe.vNotNegative' });
  });
  protected readonly state = new EditorRun();
  protected readonly errors = this.state.errors;
  protected readonly busy = this.state.busy;

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const id = this.isNew() ? uniqueId(slugify(this.model().name), this.takenIds()) : this.model().id;
      const parsed = Pot.safeParse(toPot({ ...this.model(), id }, this.roomId()));
      if (!parsed.success) return void this.errors.set(issueLines(parsed.error.issues));
      await this.state.run(
        () => this.api.put('pots', parsed.data),
        () => this.done.emit(),
      );
    });
  }

  protected async remove(): Promise<void> {
    const p = this.pot();
    if (p && confirm(this.lang.t('pe.deleteAsk', { name: p.name })))
      await this.state.run(
        () => this.api.remove('pots', p.id),
        () => this.done.emit(),
      );
  }
}
