import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form, pattern, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { BxButton } from '@voidbrain/bricks/components';
import { Clock } from '../clock';
import { Hub } from '../hub';
import { Language } from '../language';
import { Notices } from '../nerv-notice';
import { ID_PATTERN } from './drafts';
import { EditorRun } from './editor-run';
import { FieldError } from './field-error';
import { SetupApi } from './setup-api';

/** Setup overview: rooms, grow calendars and agents. */
@Component({
  selector: 'gr-setup-page',
  imports: [BxButton, RouterLink, FormField, FieldError],
  template: `
    <h1>{{ lang.t('shell.setup') }}</h1>

    <section aria-labelledby="rooms-title">
      <div class="section-head">
        <h2 id="rooms-title">{{ lang.t('setup.rooms') }}</h2>
        <a class="button-link" routerLink="/setup/rooms/new">{{ lang.t('setup.addRoom') }}</a>
      </div>
      @if (rooms().length) {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">{{ lang.t('setup.colRoom') }}</th>
                <th scope="col">{{ lang.t('setup.colAgent') }}</th>
                <th scope="col">{{ lang.t('setup.colProbes') }}</th>
                <th scope="col">{{ lang.t('setup.colPumps') }}</th>
                <th scope="col">{{ lang.t('setup.colCalendar') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (r of rooms(); track r.room.id) {
                <tr>
                  <td><a [routerLink]="['/setup/rooms', r.room.id]">{{ r.room.name }}</a></td>
                  <td>{{ r.room.agentId ?? lang.t('setup.none') }}</td>
                  <td>{{ r.probes }}</td>
                  <td>{{ r.actuators }}</td>
                  <td>{{ r.calendar ?? lang.t('setup.none') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="empty">{{ lang.t('setup.noRooms') }}</p>
      }
    </section>

    <section aria-labelledby="plants-link-title">
      <div class="section-head">
        <h2 id="plants-link-title">{{ lang.t('setup.plantsStrains') }}</h2>
        <a class="button-link" routerLink="/setup/plants">{{ lang.t('setup.open') }}</a>
      </div>
      <p class="muted">{{ plantSummary() }}</p>
    </section>

    <section aria-labelledby="calendars-title">
      <div class="section-head">
        <h2 id="calendars-title">{{ lang.t('setup.calendars') }}</h2>
        <a class="button-link" routerLink="/setup/calendars/new">{{ lang.t('setup.addCalendar') }}</a>
      </div>
      <ul class="plain">
        @for (c of calendars(); track c.id) {
          <li>
            <a [routerLink]="['/setup/calendars', c.id]">{{ c.name }}</a>
            <span class="muted">{{ lang.t('setup.calendarLine', { phases: c.phases.length, days: days(c.phases) }) }}</span>
          </li>
        }
      </ul>
    </section>

    <section aria-labelledby="push-title">
      <div class="section-head"><h2 id="push-title">{{ lang.t('setup.notifications') }}</h2></div>
      <p class="hint">{{ lang.t('setup.pushHint') }}</p>
      @switch (notices.push()) {
        @case ('on') {
          <p class="muted" role="status">{{ lang.t('setup.pushOn') }} {{ lang.t('setup.pushOnHint') }}</p>
        }
        @case ('unsupported') {
          <p class="muted">{{ lang.t('setup.pushUnsupported') }}</p>
        }
        @case ('denied') {
          <p class="muted" role="status">{{ lang.t('setup.pushDenied') }}</p>
        }
        @case ('unavailable') {
          <p class="muted" role="status">{{ lang.t('setup.pushUnavailable') }}</p>
        }
        @case ('failed') {
          <p class="form-errors" role="alert">{{ lang.t('setup.pushFailed') }}</p>
        }
      }
      @if (notices.push() !== 'unsupported' && notices.push() !== 'checking') {
        <div>
          <bx-button variant="ghost" size="sm" (pressed)="notices.enablePush()">{{ lang.t('setup.pushEnable') }}</bx-button>
        </div>
      }
    </section>

    <section aria-labelledby="agents-title">
      <div class="section-head"><h2 id="agents-title">{{ lang.t('setup.agents') }}</h2></div>
      <p class="hint">
        {{ lang.t('setup.agentsHint1') }} <code>/etc/grover/agent.env</code>{{ lang.t('setup.agentsHint2') }}
      </p>
      @if (agents().length) {
        <div class="table-wrap">
          <table class="table">
            <thead><tr>
                <th scope="col">{{ lang.t('setup.colAgent') }}</th>
                <th scope="col">{{ lang.t('setup.colStatus') }}</th>
                <th scope="col">{{ lang.t('setup.colRoom') }}</th>
                <th scope="col"><span class="sr-only">{{ lang.t('setup.actions') }}</span></th>
              </tr></thead>
            <tbody>
              @for (a of agents(); track a.agentId) {
                <tr>
                  <td>{{ a.agentId }}</td>
                  <td>{{ a.online ? lang.t('setup.online') : lang.t('setup.offlineSeen', { ago: ago(a.lastSeen) }) }}</td>
                  <td>{{ roomName(a.roomId) }}</td>
                  <td class="actions">
                    <bx-button variant="ghost" size="sm" [disabled]="run.busy()" (pressed)="rotate(a.agentId)">{{
                      lang.t('setup.newToken')
                    }}</bx-button>
                    <bx-button variant="danger" size="sm" [disabled]="run.busy()" (pressed)="remove(a.agentId)">{{
                      lang.t('setup.remove')
                    }}</bx-button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <form class="register" (submit)="register($event)" novalidate [attr.aria-label]="lang.t('setup.registerForm')">
        <label class="field">
          {{ lang.t('setup.newAgentId') }}
          <input type="text" [formField]="f.id" placeholder="pi-1" />
          <gr-field-error [state]="f.id()" />
        </label>
        <bx-button variant="primary" type="submit" [disabled]="run.busy()">{{ lang.t('setup.register') }}</bx-button>
      </form>

      @if (issued(); as t) {
        <div class="token" role="status">
          <p>
            {{ lang.t('setup.tokenFor1') }} <strong>{{ t.agentId }}</strong>{{ lang.t('setup.tokenFor2') }}
          </p>
          <pre><code>GROVER_AGENT_ID={{ t.agentId }}
GROVER_AGENT_TOKEN={{ t.token }}</code></pre>
          <div class="form-actions">
            <bx-button variant="ghost" size="sm" (pressed)="copy(t)">{{
              lang.t(copied() ? 'setup.copied' : 'setup.copy')
            }}</bx-button>
            <bx-button variant="ghost" size="sm" (pressed)="issued.set(null)">{{ lang.t('setup.done') }}</bx-button>
          </div>
        </div>
      }
      @if (run.errors().length) {
        <ul class="form-errors" role="alert">
          @for (e of run.errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--gr-space-10);
    }
    h1 {
      margin: 0;
      font-size: 1.5rem;
    }
    section {
      display: grid;
      gap: var(--bx-space-3);
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      h2 {
        margin: 0;
        font-size: 1.125rem;
      }
    }
    .button-link {
      font-size: 0.875rem;
      padding: var(--bx-space-2) var(--bx-space-4);
      border: 1px solid var(--bx-border);
      border-radius: var(--bx-radius);
      color: var(--bx-text);
      text-decoration: none;
    }
    .plain {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--bx-space-2);
      li {
        display: flex;
        gap: var(--bx-space-3);
        align-items: baseline;
      }
    }
    .muted,
    .empty {
      color: var(--bx-text-muted);
      font-size: 0.875rem;
      margin: 0;
    }
    .register {
      display: flex;
      gap: var(--bx-space-3);
      align-items: end;
      max-width: 28rem;
      .field {
        flex: 1;
      }
    }
    .token {
      border: 1px solid var(--bx-accent);
      border-radius: var(--gr-radius-lg);
      padding: var(--bx-space-4);
      background: var(--bx-surface-raised);
      p {
        margin: 0 0 var(--bx-space-2);
      }
      pre {
        margin: 0;
        padding: var(--bx-space-3);
        background: var(--bx-surface-sunken);
        border-radius: var(--bx-radius);
        overflow-x: auto;
        font-size: 0.8125rem;
      }
    }
  `,
})
export class SetupPage {
  private readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
  private readonly api = inject(SetupApi);
  private readonly clock = inject(Clock);
  protected readonly notices = inject(Notices);

  constructor() {
    void this.notices.checkPush();
  }

  protected readonly rooms = computed(() => {
    const s = this.hub.snapshot();
    if (!s) return [];
    return s.rooms.map((room) => ({
      room,
      probes: s.probes.filter((p) => p.roomId === room.id).length,
      actuators: s.actuators.filter((a) => a.roomId === room.id).length,
      calendar: s.calendars.find((c) => c.id === room.calendarId)?.name ?? null,
    }));
  });
  protected readonly calendars = computed(() => this.hub.snapshot()?.calendars ?? []);
  protected readonly plantSummary = computed(() => {
    const s = this.hub.snapshot();
    const growing = (s?.plants ?? []).filter((p) => p.harvestedOn === null && p.endedOn === null).length;
    return this.lang.t('setup.plantSummary', {
      growing,
      strains: (s?.strains ?? []).length,
      breeders: (s?.breeders ?? []).length,
    });
  });
  protected readonly agents = computed(() => this.hub.snapshot()?.agents ?? []);

  protected readonly model = signal({ id: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.id, { message: 'setup.idRequired' });
    pattern(p.id, ID_PATTERN, { message: 'setup.idPattern' });
  });
  protected readonly run = new EditorRun();
  protected readonly issued = signal<{ agentId: string; token: string } | null>(null);
  protected readonly copied = signal(false);

  protected days(phases: readonly { days: number }[]): number {
    return phases.reduce((n, p) => n + p.days, 0);
  }
  protected ago(at: number | null): string {
    return this.lang.ago(at, this.clock.now());
  }
  protected roomName(id: string | null): string {
    return id ? (this.hub.snapshot()?.rooms.find((r) => r.id === id)?.name ?? id) : this.lang.t('setup.none');
  }

  protected async register(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const agentId = this.model().id;
      if (this.agents().some((a) => a.agentId === agentId)) {
        this.run.errors.set([this.lang.t('setup.alreadyRegistered', { agentId })]);
        return;
      }
      await this.issue(agentId);
      this.model.set({ id: '' });
      this.f().reset();
    });
  }

  protected async rotate(agentId: string): Promise<void> {
    if (confirm(this.lang.t('setup.rotateAsk', { agentId }))) await this.issue(agentId);
  }

  protected async remove(agentId: string): Promise<void> {
    const last = this.agents().every((a) => a.agentId === agentId);
    if (!confirm(this.lang.t(last ? 'setup.removeLastAsk' : 'setup.removeAsk', { agentId }))) return;
    await this.run.run(
      () => this.api.removeAgent(agentId),
      () => this.issued.set(null),
    );
  }

  private async issue(agentId: string): Promise<void> {
    let token = '';
    await this.run.run(
      async () => (token = await this.api.issueToken(agentId)),
      () => {
        this.copied.set(false);
        this.issued.set({ agentId, token });
      },
    );
  }

  protected async copy(t: { agentId: string; token: string }): Promise<void> {
    try {
      await navigator.clipboard.writeText(`GROVER_AGENT_ID=${t.agentId}\nGROVER_AGENT_TOKEN=${t.token}\n`);
      this.copied.set(true);
    } catch {
      this.run.errors.set([this.lang.t('setup.copyFailed')]);
    }
  }
}
