import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FormField, form, max, min, pattern, required, submit } from '@angular/forms/signals';
import { Breeder, Plant, Strain, type Pot } from '@grover/contracts';
import { BxButton } from '@voidbrain/bricks/components';
import { Language } from '../language';
import { NUMBER_TEXT, issueLines, slugify, uniqueId } from './drafts';
import { EditorRun } from './editor-run';
import { FieldError } from './field-error';
import { breederDraft, plantDraft, strainDraft, toBreeder, toPlant, toStrain } from './plant-drafts';
import { SetupApi } from './setup-api';

@Component({
  selector: 'gr-breeder-editor',
  imports: [BxButton, FormField, FieldError],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('be.new') : lang.t('be.edit', { name: breeder()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('ed.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('be.website') }}
          <input type="text" inputmode="url" [formField]="f.website" placeholder="https://" />
        </label>
        <label class="field wide">
          {{ lang.t('ed.notes') }}
          <input type="text" [formField]="f.notes" />
        </label>
      </div>
      @if (run.errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of run.errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
      <div class="form-actions">
        <bx-button variant="primary" type="submit" [disabled]="run.busy()">{{ lang.t('ed.save') }}</bx-button>
        <bx-button variant="ghost" (pressed)="done.emit()">{{ lang.t('ed.cancel') }}</bx-button>
        <span class="spacer"></span>
        @if (!isNew()) {
          <bx-button variant="danger" [disabled]="run.busy()" (pressed)="remove()">{{ lang.t('be.delete') }}</bx-button>
        }
      </div>
    </form>
  `,
})
export class BreederEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly breeder = input<Breeder | null>(null);
  readonly takenIds = input<readonly string[]>([]);
  readonly done = output<void>();
  protected readonly isNew = computed(() => !this.breeder());
  protected readonly model = linkedSignal(() => breederDraft(this.breeder() ?? undefined));
  protected readonly f = form(this.model, (p) => required(p.name, { message: 'ed.vName' }));
  protected readonly run = new EditorRun();

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const id = this.isNew() ? uniqueId(slugify(this.model().name), this.takenIds()) : this.model().id;
      const parsed = Breeder.safeParse(toBreeder({ ...this.model(), id }));
      if (!parsed.success) return void this.run.errors.set(issueLines(parsed.error.issues));
      await this.run.run(
        () => this.api.put('breeders', parsed.data),
        () => this.done.emit(),
      );
    });
  }
  protected async remove(): Promise<void> {
    const b = this.breeder();
    if (b && confirm(this.lang.t('be.deleteAsk', { name: b.name })))
      await this.run.run(
        () => this.api.remove('breeders', b.id),
        () => this.done.emit(),
      );
  }
}

@Component({
  selector: 'gr-strain-editor',
  imports: [BxButton, FormField, FieldError],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('st.new') : lang.t('st.edit', { name: strain()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('ed.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('st.breeder') }}
          <select [formField]="f.breederId">
            <option value="">{{ lang.t('ed.unknown') }}</option>
            @for (b of breeders(); track b.id) {
              <option [value]="b.id">{{ b.name }}</option>
            }
          </select>
        </label>
        <label class="field">
          {{ lang.t('st.sativa') }}
          <input type="text" inputmode="decimal" [formField]="f.sativaPercent" />
          <span class="hint">{{ indica() }}</span>
          <gr-field-error [state]="f.sativaPercent()" />
        </label>
        <label class="field">
          {{ lang.t('st.thc') }}
          <input type="text" inputmode="decimal" [formField]="f.thcPercent" />
          <gr-field-error [state]="f.thcPercent()" />
        </label>
        <label class="field">
          {{ lang.t('st.cbd') }}
          <input type="text" inputmode="decimal" [formField]="f.cbdPercent" />
          <gr-field-error [state]="f.cbdPercent()" />
        </label>
        <label class="field">
          {{ lang.t('st.flowering') }}
          <input type="text" inputmode="numeric" [formField]="f.floweringDays" />
          <gr-field-error [state]="f.floweringDays()" />
        </label>
        <label class="field check"><input type="checkbox" [formField]="f.autoflower" /> {{ lang.t('st.auto') }}</label>
        <fieldset class="field wide parents">
          <legend>{{ lang.t('st.parents') }}</legend>
          @for (s of otherStrains(); track s.id) {
            <label class="check-inline">
              <input type="checkbox" [checked]="model().parentIds.includes(s.id)" (change)="toggleParent(s.id, $any($event.target).checked)" />
              {{ s.name }}
            </label>
          } @empty {
            <span class="hint">{{ lang.t('st.addParents') }}</span>
          }
        </fieldset>
        <label class="field wide">
          {{ lang.t('st.notes') }}
          <input type="text" [formField]="f.notes" />
        </label>
      </div>
      @if (run.errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of run.errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
      <div class="form-actions">
        <bx-button variant="primary" type="submit" [disabled]="run.busy()">{{ lang.t('ed.save') }}</bx-button>
        <bx-button variant="ghost" (pressed)="done.emit()">{{ lang.t('ed.cancel') }}</bx-button>
        <span class="spacer"></span>
        @if (!isNew()) {
          <bx-button variant="danger" [disabled]="run.busy()" (pressed)="remove()">{{ lang.t('st.delete') }}</bx-button>
        }
      </div>
    </form>
  `,
  styles: `
    .parents {
      border: 0;
      padding: 0;
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--bx-space-1) var(--bx-space-3);
      legend {
        width: 100%;
        margin-bottom: var(--bx-space-1);
      }
    }
    .check-inline {
      display: inline-flex;
      gap: var(--bx-space-1);
      align-items: center;
      color: var(--bx-text);
      font-size: 0.875rem;
    }
  `,
})
export class StrainEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly strain = input<Strain | null>(null);
  readonly strains = input<readonly Strain[]>([]);
  readonly breeders = input<readonly Breeder[]>([]);
  readonly done = output<void>();
  protected readonly isNew = computed(() => !this.strain());
  protected readonly model = linkedSignal(() => strainDraft(this.strain() ?? undefined));
  protected readonly otherStrains = computed(() => this.strains().filter((s) => s.id !== this.strain()?.id));
  protected readonly indica = computed(() => {
    const n = Number(this.model().sativaPercent);
    return this.model().sativaPercent.trim() !== '' && n >= 0 && n <= 100
      ? this.lang.t('st.indica', { n: this.lang.num(100 - n) })
      : this.lang.t('st.indicaRest');
  });
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'ed.vName' });
    for (const k of [p.sativaPercent, p.thcPercent, p.cbdPercent, p.floweringDays])
      pattern(k, NUMBER_TEXT, { message: 'ed.vNumber' });
  });
  protected readonly run = new EditorRun();

  protected toggleParent(id: string, on: boolean): void {
    this.model.update((d) => ({
      ...d,
      parentIds: on ? [...new Set([...d.parentIds, id])] : d.parentIds.filter((p) => p !== id),
    }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const id = this.isNew()
        ? uniqueId(
            slugify(this.model().name),
            this.strains().map((s) => s.id),
          )
        : this.model().id;
      const parsed = Strain.safeParse(toStrain({ ...this.model(), id }));
      if (!parsed.success) return void this.run.errors.set(issueLines(parsed.error.issues));
      await this.run.run(
        () => this.api.put('strains', parsed.data),
        () => this.done.emit(),
      );
    });
  }
  protected async remove(): Promise<void> {
    const s = this.strain();
    if (s && confirm(this.lang.t('st.deleteAsk', { name: s.name })))
      await this.run.run(
        () => this.api.remove('strains', s.id),
        () => this.done.emit(),
      );
  }
}

@Component({
  selector: 'gr-plant-editor',
  imports: [BxButton, FormField, FieldError],
  template: `
    <form class="editor" (submit)="save($event)" novalidate>
      <h3>{{ isNew() ? lang.t('pl.new') : lang.t('pl.edit', { name: plant()!.name }) }}</h3>
      <div class="form-grid">
        <label class="field">
          {{ lang.t('ed.name') }}
          <input type="text" [formField]="f.name" />
          <gr-field-error [state]="f.name()" />
        </label>
        <label class="field">
          {{ lang.t('pl.strain') }}
          <select [formField]="f.strainId" (change)="strainChosen()">
            <option value="">{{ lang.t('ed.unknown') }}</option>
            @for (s of strains(); track s.id) {
              <option [value]="s.id">{{ s.name }}</option>
            }
          </select>
        </label>
        <label class="field">
          {{ lang.t('pl.seedFrom') }}
          <select [formField]="f.breederId">
            <option value="">{{ lang.t('ed.unknown') }}</option>
            @for (b of breeders(); track b.id) {
              <option [value]="b.id">{{ b.name }}</option>
            }
          </select>
        </label>
        <label class="field">
          {{ lang.t('pl.generation') }}
          <input type="number" [formField]="f.generation" />
          <span class="hint">{{ genLabel() }}</span>
          <gr-field-error [state]="f.generation()" />
        </label>
        @if (model().generation > 0) {
          <label class="field">
            {{ lang.t('pl.mother') }}
            <select [formField]="f.motherId">
              <option value="">{{ lang.t('pl.notRecorded') }}</option>
              @for (m of mothers(); track m.id) {
                <option [value]="m.id">{{ m.name }} ({{ lang.generation(m.generation) }})</option>
              }
            </select>
          </label>
        }
        <label class="field">
          {{ lang.t('pl.pot') }}
          <select [formField]="f.potId">
            <option value="">{{ lang.t('pl.noPot') }}</option>
            @for (p of pots(); track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
          </select>
        </label>
        <label class="field">
          {{ lang.t('pl.medium') }}
          <select [formField]="f.medium">
            <option value="">{{ lang.t('ed.unknown') }}</option>
            <option value="hydro">{{ lang.t('pl.hydro') }}</option>
            <option value="coco">{{ lang.t('pl.coco') }}</option>
            <option value="soil">{{ lang.t('pl.soil') }}</option>
          </select>
        </label>
        <label class="field">{{ lang.t('pl.started') }} <input type="date" [formField]="f.startedOn" /></label>
        <label class="field">{{ lang.t('pl.placed') }} <input type="date" [formField]="f.placedOn" /></label>
        <label class="field">{{ lang.t('pl.trimmed') }} <input type="date" [formField]="f.trimmedOn" /></label>
        <label class="field">{{ lang.t('pl.bloom') }} <input type="date" [formField]="f.bloomOn" /></label>
        <label class="field">{{ lang.t('pl.flush') }} <input type="date" [formField]="f.flushOn" /></label>
        <label class="field">{{ lang.t('pl.harvested') }} <input type="date" [formField]="f.harvestedOn" /></label>
        <label class="field">{{ lang.t('pl.ended') }} <input type="date" [formField]="f.endedOn" /></label>
        <label class="field">
          {{ lang.t('pl.yield') }}
          <input type="text" inputmode="decimal" [formField]="f.yieldGrams" />
          <gr-field-error [state]="f.yieldGrams()" />
        </label>
        <label class="field wide">
          {{ lang.t('ed.notes') }}
          <input type="text" [formField]="f.notes" />
        </label>
      </div>
      @if (run.errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of run.errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
      <div class="form-actions">
        <bx-button variant="primary" type="submit" [disabled]="run.busy()">{{ lang.t('ed.save') }}</bx-button>
        <bx-button variant="ghost" (pressed)="done.emit()">{{ lang.t('ed.cancel') }}</bx-button>
        <span class="spacer"></span>
        @if (!isNew()) {
          <bx-button variant="danger" [disabled]="run.busy()" (pressed)="remove()">{{ lang.t('pl.delete') }}</bx-button>
        }
      </div>
    </form>
  `,
})
export class PlantEditor {
  private readonly api = inject(SetupApi);
  protected readonly lang = inject(Language);
  readonly plant = input<Plant | null>(null);
  readonly plants = input<readonly Plant[]>([]);
  readonly strains = input<readonly Strain[]>([]);
  readonly breeders = input<readonly Breeder[]>([]);
  readonly pots = input<readonly Pot[]>([]);
  readonly done = output<void>();
  protected readonly isNew = computed(() => !this.plant());
  protected readonly model = linkedSignal(() => plantDraft(this.plant() ?? undefined));
  /** Mothers: plants of the same strain (any when the strain is unknown), never the plant itself. */
  protected readonly mothers = computed(() =>
    this.plants().filter(
      (p) => p.id !== this.plant()?.id && (!this.model().strainId || p.strainId === this.model().strainId),
    ),
  );
  protected readonly genLabel = computed(() =>
    this.lang.generation(Math.max(0, Math.round(this.model().generation || 0))),
  );
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'ed.vName' });
    min(p.generation, 0, { message: 'pl.vGen' });
    max(p.generation, 99, { message: 'pl.vGenMax' });
    pattern(p.yieldGrams, NUMBER_TEXT, { message: 'ed.vNumber' });
  });
  protected readonly run = new EditorRun();

  /** A new plant takes its strain's breeder unless one is chosen. */
  protected strainChosen(): void {
    const strain = this.strains().find((s) => s.id === this.model().strainId);
    if (strain?.breederId && !this.model().breederId)
      this.model.update((d) => ({ ...d, breederId: strain.breederId! }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const id = this.isNew()
        ? uniqueId(
            slugify(this.model().name),
            this.plants().map((p) => p.id),
          )
        : this.model().id;
      const parsed = Plant.safeParse(toPlant({ ...this.model(), id }));
      if (!parsed.success) return void this.run.errors.set(issueLines(parsed.error.issues));
      await this.run.run(
        () => this.api.put('plants', parsed.data),
        () => this.done.emit(),
      );
    });
  }
  protected async remove(): Promise<void> {
    const p = this.plant();
    if (p && confirm(this.lang.t('pl.deleteAsk', { name: p.name })))
      await this.run.run(
        () => this.api.remove('plants', p.id),
        () => this.done.emit(),
      );
  }
}
