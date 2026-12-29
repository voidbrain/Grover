import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BxAlert, BxButton, BxFormField } from '@voidbrain/bricks/components';
import { Hub } from './hub';
import type { Lang } from './i18n';
import { Language } from './language';
import { Notices, whenText } from './nerv-notice';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BxAlert, BxButton, BxFormField],
  selector: 'gr-root',
  template: `
    <a class="skip" href="#main">{{ i18n.t('shell.skip') }}</a>
    <header class="top">
      <a routerLink="/" class="brand">Grover</a>
      <nav [attr.aria-label]="i18n.t('shell.navLabel')">
        <a routerLink="/" routerLinkActive="current" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">{{ i18n.t('shell.dashboard') }}</a>
        <a routerLink="/setup" routerLinkActive="current" ariaCurrentWhenActive="page">{{ i18n.t('shell.setup') }}</a>
      </nav>
      <fieldset class="lang">
        <legend class="sr-only">{{ i18n.t('shell.language') }}</legend>
        @for (l of langs; track l) {
          <button
            type="button"
            class="ghost small"
            [class.current]="i18n.lang() === l"
            [attr.aria-pressed]="i18n.lang() === l"
            [attr.lang]="l"
            (click)="i18n.set(l)"
          >
            {{ l.toUpperCase() }}
          </button>
        }
      </fieldset>
      <span class="conn" [class.down]="!hub.connected()" role="status">
        {{ hub.connected() ? i18n.t('shell.live') : i18n.t('shell.offline') }}
      </span>
    </header>
    @if (hub.unpaired(); as why) {
      <bx-alert class="pair" tone="danger" announce="assertive">
        <p>{{ i18n.t(why === 'wrong' ? 'pair.wrong' : 'pair.missing') }}</p>
        <p>{{ i18n.t('pair.how') }} <code>npm run hub -- token {{ i18n.t('pair.name') }}</code></p>
        <form (submit)="$event.preventDefault(); hub.pair(token.value)">
          <bx-form-field [label]="i18n.t('pair.label')">
            <input #token type="password" autocomplete="off" spellcheck="false" required />
          </bx-form-field>
          <bx-button variant="primary" type="submit" size="sm">{{ i18n.t('pair.submit') }}</bx-button>
        </form>
      </bx-alert>
    }
    @if (hub.snapshot()?.nerv; as nerv) {
      @if (nerv.silent && nerv.lastReadAt !== null) {
        <bx-alert class="nerv" tone="warn" announce="polite">
          {{ i18n.t('nerv.silent', { when: when(nerv.lastReadAt) }) }} {{ i18n.t('nerv.silentHint') }}
          @if (notices.permission() === 'default') {
            <bx-button variant="ghost" size="sm" (pressed)="notices.enable()">{{ i18n.t('nerv.enable') }}</bx-button>
          }
        </bx-alert>
      }
    }
    @if (hub.lastError(); as err) {
      <div class="alert" role="alert">
        <span>{{ err }}</span>
        <bx-button variant="ghost" size="sm" (pressed)="hub.lastError.set(null)">{{ i18n.t('shell.dismiss') }}</bx-button>
      </div>
    }
    <main id="main" tabindex="-1">
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: block;
      max-width: 72rem;
      margin: 0 auto;
      padding: var(--bx-space-4) var(--bx-space-4) var(--gr-space-10);
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--bx-space-6);
      @media (max-width: 40rem) {
        flex-wrap: wrap;
        row-gap: var(--bx-space-2);
      }
    }
    .brand {
      font-weight: 700;
      font-size: 1.25rem;
      color: var(--bx-text);
      text-decoration: none;
      letter-spacing: -0.01em;
    }
    nav {
      display: flex;
      gap: var(--bx-space-4);
      margin-right: auto;
      margin-left: var(--bx-space-6);
      a {
        color: var(--bx-text-muted);
        text-decoration: none;
        font-size: 0.9375rem;
        padding: var(--bx-space-1) 0;
        border-bottom: 2px solid transparent;
        &.current {
          color: var(--bx-text);
          border-bottom-color: var(--bx-accent);
        }
      }
    }
    .lang {
      display: flex;
      gap: var(--bx-space-1);
      border: 0;
      margin: 0 var(--bx-space-3) 0 0;
      padding: 0;
      .current {
        border-bottom: 2px solid var(--bx-accent);
      }
    }
    .conn {
      font-size: 0.8125rem;
      padding: var(--bx-space-1) var(--bx-space-3);
      border-radius: 999px;
      background: color-mix(in srgb, var(--bx-ok) 18%, transparent);
      &.down {
        background: color-mix(in srgb, var(--bx-warn) 22%, transparent);
      }
    }
    bx-alert.pair {
      display: block;
      margin-bottom: var(--bx-space-4);
      form {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: var(--bx-space-3);
      }
    }
    bx-alert.nerv {
      display: block;
      margin-bottom: var(--bx-space-4);
    }
    .alert {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--bx-space-3);
      padding: var(--bx-space-3) var(--bx-space-4);
      margin-bottom: var(--bx-space-4);
      border-radius: var(--bx-radius);
      border: 1px solid var(--bx-danger);
      background: color-mix(in srgb, var(--bx-danger) 10%, var(--bx-surface-raised));
    }
    main:focus {
      outline: none;
    }
  `,
})
export class App {
  protected readonly hub = inject(Hub);
  protected readonly i18n = inject(Language);
  protected readonly notices = inject(Notices);
  protected readonly langs: readonly Lang[] = ['it', 'en'];
  protected when(ms: number): string {
    return whenText(ms, this.i18n);
  }
}
