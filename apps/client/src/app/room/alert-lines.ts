import { Component, inject, input } from '@angular/core';
import type { Alert } from '@grover/contracts';
import { BxAlert, BxButton } from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import { Language } from '../language';

/**
 * Open alerts, one line each. Two can be dismissed: an agent that may still be running (B-043), and an output that may
 * still be on after it and its agent were deleted (B-054).
 */
@Component({
  selector: 'gr-alert-lines',
  imports: [BxAlert, BxButton],
  template: `
    <ul class="alerts" [attr.aria-label]="lang.t('room.alerts')">
      @for (a of alerts(); track a.key) {
        <li>
          <bx-alert [tone]="a.level === 'bad' ? 'danger' : 'warn'">
          {{ lang.hub(a.message, a.text) }}
          @if (
            a.text?.code === 'alert.agentMayRun' ||
            a.text?.code === 'alert.agentHolds' ||
            a.text?.code === 'alert.stuckGone'
          ) {
            <bx-button
              bx-alert-actions
              variant="ghost"
              size="sm"
              [disabled]="!hub.connected() || hub.busy().has(a.key)"
              (pressed)="hub.dismiss(a.key)"
            >
              {{ lang.t('shell.dismiss') }}
            </bx-button>
          }
          </bx-alert>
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
  `,
})
export class AlertLines {
  readonly alerts = input.required<Alert[]>();
  protected readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
}
