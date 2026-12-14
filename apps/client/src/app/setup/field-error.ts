import { Component, inject, input } from '@angular/core';
import { isMessageKey } from '../i18n';
import { Language } from '../language';

/** The first error of a field, once the user has touched it (or tried to save). A message that is a message key is shown in the chosen language. */
@Component({
  selector: 'gr-field-error',
  template: `
    @if (state().touched() && state().errors().length) {
      <span class="field-error" role="alert">{{ text(state().errors()[0]!.message) }}</span>
    }
  `,
  styles: `
    .field-error {
      color: var(--bx-danger);
      font-size: 0.75rem;
    }
  `,
})
export class FieldError {
  private readonly lang = inject(Language);
  readonly state = input.required<{ touched(): boolean; errors(): readonly { message?: string }[] }>();

  protected text(message: string | undefined): string {
    if (message === undefined) return this.lang.t('form.check');
    return isMessageKey(message) ? this.lang.t(message) : message;
  }
}
