import { Component, computed, inject } from '@angular/core';
import { Hub } from './hub';
import { Language } from './language';
import { RoomCard } from './room/room-card';

const sourceKey = {
  schedule: 'activity.schedule',
  manual: 'activity.manual',
  mcp: 'activity.mcp',
  feed: 'activity.feed',
  safety: 'activity.safety',
  timer: 'activity.timer',
} as const;

@Component({
  selector: 'gr-dashboard',
  imports: [RoomCard],
  template: `
    @for (room of hub.rooms(); track room.id) {
      <gr-room-card [room]="room" />
    } @empty {
      @if (hub.snapshot()) {
        <p class="empty">{{ i18n.t('dashboard.noRooms') }}</p>
      } @else {
        <p class="empty" role="status">{{ i18n.t('dashboard.connecting') }}</p>
      }
    }
    @if (hub.recent().length) {
      <section class="activity" aria-labelledby="activity-title">
        <h2 id="activity-title">{{ i18n.t('dashboard.activity') }}</h2>
        <ul>
          @for (a of hub.recent(); track $index) {
            <li>
              <time>{{ i18n.time(a.at) }}</time>
              <span>{{ name(a.actuatorId) }} {{ i18n.t(a.state === 'on' ? 'activity.on' : 'activity.off') }}</span>
              <span class="muted">{{ i18n.t(sourceKey[a.source]) }}@if (a.ranMs) { · {{ i18n.num(a.ranMs / 1000, 1) }} s }</span>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--bx-space-6);
    }
    .empty {
      color: var(--bx-text-muted);
    }
    .activity h2 {
      font-size: 1rem;
      margin: 0 0 var(--bx-space-2);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--bx-space-1);
      font-size: 0.875rem;
    }
    li {
      display: flex;
      gap: var(--bx-space-3);
    }
    time,
    .muted {
      color: var(--bx-text-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Dashboard {
  protected readonly hub = inject(Hub);
  protected readonly i18n = inject(Language);
  protected readonly sourceKey = sourceKey;
  private readonly names = computed(() => new Map((this.hub.snapshot()?.actuators ?? []).map((a) => [a.id, a.name])));
  protected name(id: string): string {
    return this.names().get(id) ?? id;
  }
}
