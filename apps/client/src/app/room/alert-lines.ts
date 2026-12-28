import { Component, inject, input } from '@angular/core';
import type { Alert } from '@grover/contracts';
import { BxButton } from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import { Language } from '../language';

/**
 * Open alerts, one line each. Two can be dismissed: an agent that may still be running (B-043), and an output that may
 * still be on after it and its agent were deleted (B-054).
 */
@Component({
  selector: 'gr-alert-lines',
  imports: [BxButton],
  template: `
    <ul class="alerts" [attr.aria-label]="lang.t('room.alerts')">
      @for (a of alerts(); track a.key) {
        <li [attr.data-level]="a.level">
          <span>{{ lang.hub(a.message, a.text) }}</span>
          @if (
            a.text?.code === 'alert.agentMayRun' ||
            a.text?.code === 'alert.agentHolds' ||
            a.text?.code === 'alert.stuckGone'
          ) {
            <bx-button
              variant="ghost"
              size="sm"
              [disabled]="!hub.connected() || hub.busy().has(a.key)"
              (pressed)="hub.dismiss(a.key)"
            >
              {{ lang.t('shell.dismiss') }}
            </bx-button>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--bx-space-2);
    }
    li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--bx-space-3);
      padding: var(--bx-space-2) var(--bx-space-3);
      border-radius: var(--bx-radius);
      border-left: 4px solid var(--bx-warn);
      background: color-mix(in srgb, var(--bx-warn) 10%, var(--bx-surface-raised));
      font-size: 0.875rem;
      &[data-level='bad'] {
        border-left-color: var(--bx-danger);
        background: color-mix(in srgb, var(--bx-danger) 10%, var(--bx-surface-raised));
      }
    }
  `,
})
export class AlertLines {
  readonly alerts = input.required<Alert[]>();
  protected readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
}
