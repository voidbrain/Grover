import { NUTRIENT_PALETTE, SUPPLY_TANKS, type SupplyTankId } from '@grover/contracts/kinds';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form, max, min, pattern, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Room } from '@grover/contracts';
import { isPump } from '@grover/contracts/kinds';
import { BxButton } from '@voidbrain/bricks/components';
import { Hub } from '../hub';
import type { MessageKey } from '../i18n';
import { Language } from '../language';
import { ActuatorEditor } from './actuator-editor';
import {
  actuatorWiring,
  describeDays,
  describeRule,
  issueLines,
  probeWiring,
  roomDraft,
  slugify,
  toRoom,
  uniqueId,
} from './drafts';
import { EditorRun } from './editor-run';
import { FieldError } from './field-error';
import { ACTUATOR_LABELS } from './labels';
import { PotEditor } from './pot-editor';
import { ProbeEditor } from './probe-editor';
import { ScheduleEditor } from './schedule-editor';
import { SetupApi } from './setup-api';

type Editing = { kind: 'pot' | 'probe' | 'actuator' | 'schedule'; id: string | null } | null;

@Component({
  selector: 'gr-room-setup',
  imports: [BxButton, FormField, FieldError, RouterLink, PotEditor, ProbeEditor, ActuatorEditor, ScheduleEditor],
  templateUrl: './room-setup.html',
  styles: `
    .colours {
      grid-column: 1 / -1;
      border: 0;
      padding: 0;
      margin: 0;
      legend {
        padding: 0;
      }
    }
    .colour-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--bx-space-3);
      margin-top: var(--bx-space-2);
    }
    .colour {
      display: inline-flex;
      align-items: center;
      gap: var(--bx-space-2);
      input {
        width: 2.5rem;
        height: 2rem;
        padding: 0;
      }
    }
    :host {
      display: grid;
      gap: var(--bx-space-6);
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
      gap: var(--bx-space-3);
      h2 {
        margin: 0;
        font-size: 1.125rem;
      }
    }
    .card {
      background: var(--bx-surface-raised);
      border: 1px solid var(--bx-border);
      border-radius: var(--gr-radius-lg);
      padding: var(--bx-space-4);
    }
    .empty {
      color: var(--bx-text-muted);
      margin: 0;
    }
  `,
})
export class RoomSetup {
  private readonly hub = inject(Hub);
  protected readonly lang = inject(Language);
  private readonly api = inject(SetupApi);
  private readonly router = inject(Router);
  /** Route parameter; "new" for a room not saved yet. */
  readonly id = input.required<string>();

  protected readonly snapshot = this.hub.snapshot;
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly room = computed(() => this.snapshot()?.rooms.find((r) => r.id === this.id()) ?? null);
  protected readonly calendars = computed(() => this.snapshot()?.calendars ?? []);
  protected readonly agents = computed(() => this.snapshot()?.agents ?? []);
  /** Agents not already running another room. */
  protected readonly freeAgents = computed(() => {
    const used = new Set((this.snapshot()?.rooms ?? []).filter((r) => r.id !== this.id()).map((r) => r.agentId));
    return this.agents().filter((a) => !used.has(a.agentId));
  });

  /** Plants growing in this tent's pots (the ones the light can follow). */
  protected readonly tentPlants = computed(() => {
    const pots = new Set(this.pots().map((p) => p.id));
    return (this.snapshot()?.plants ?? []).filter(
      (p) => p.potId && pots.has(p.potId) && p.harvestedOn === null && p.endedOn === null,
    );
  });
  protected readonly pots = computed(() => (this.snapshot()?.pots ?? []).filter((p) => p.roomId === this.id()));
  protected readonly probes = computed(() => (this.snapshot()?.probes ?? []).filter((p) => p.roomId === this.id()));
  protected readonly waterTemps = computed(() =>
    this.probes().filter((p) => p.kind === 'water_temperature' && p.enabled),
  );
  protected readonly actuators = computed(() =>
    (this.snapshot()?.actuators ?? []).filter((a) => a.roomId === this.id()),
  );
  protected readonly schedules = computed(() => {
    const t = (key: MessageKey, params?: Record<string, string | number>) => this.lang.t(key, params);
    const probes = new Map(this.probes().map((p) => [p.id, p.name]));
    const actuators = new Map(this.actuators().map((a) => [a.id, a.name]));
    return (this.snapshot()?.schedules ?? [])
      .map((s) => ({
        schedule: s,
        target: s.target.type === 'probe' ? probes.get(s.target.probeId) : actuators.get(s.target.actuatorId),
        rule: describeRule(s.rule, t) + (s.days ? `, ${describeDays(s.days, t)}` : ''),
      }))
      .filter((row) => row.target !== undefined);
  });
  private readonly allIds = computed(() => {
    const s = this.snapshot();
    return {
      pots: s?.pots.map((p) => p.id) ?? [],
      probes: s?.probes.map((p) => p.id) ?? [],
      actuators: s?.actuators.map((a) => a.id) ?? [],
      schedules: s?.schedules.map((x) => x.id) ?? [],
      rooms: s?.rooms.map((r) => r.id) ?? [],
    };
  });
  protected readonly potIds = computed(() => this.allIds().pots);
  protected readonly probeIds = computed(() => this.allIds().probes);
  protected readonly actuatorIds = computed(() => this.allIds().actuators);
  protected readonly scheduleIds = computed(() => this.allIds().schedules);

  protected readonly probeKindTitle = (kind: keyof NonNullable<ReturnType<Hub['snapshot']>>['probeKinds']) =>
    this.snapshot()?.probeKinds[kind].title ?? kind;
  protected readonly actuatorLabels = ACTUATOR_LABELS;
  protected readonly isPump = isPump;
  protected probeWiring(b: Parameters<typeof probeWiring>[0]): string {
    return probeWiring(b, (key, params) => this.lang.t(key, params));
  }
  protected actuatorWiring(b: Parameters<typeof actuatorWiring>[0]): string {
    return actuatorWiring(b, (key, params) => this.lang.t(key, params));
  }

  // ── room form ────────────────────────────────────────────────────────────
  protected readonly model = linkedSignal(() => roomDraft(this.room() ?? undefined));
  protected readonly supplyTanks = SUPPLY_TANKS;
  protected readonly palette = NUTRIENT_PALETTE;
  protected setTankColour(tank: SupplyTankId, hex: string): void {
    if (/^#[0-9a-f]{6}$/.test(hex))
      this.model.update((d) => ({ ...d, tankColours: { ...d.tankColours, [tank]: hex } }));
  }
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'rs.vName' });
    min(p.mixEmptyLevel, 0, { message: 'rs.vNotNegative' });
    min(p.mixSettleSeconds, 0, { message: 'rs.vNotNegative' });
    max(p.mixSettleSeconds, 3600, { message: 'rs.vAtMostHour' });
    min(p.feedCooldownMinutes, 1, { message: 'rs.vAtLeastMinute' });
    pattern(p.lightStart, /^([01]\d|2[0-3]):[0-5]\d$/, { message: 'rs.vHhmm' });
    min(p.waterEc, 0, { message: 'rs.vEc' });
    max(p.waterEc, 5, { message: 'rs.vEc' });
    min(p.waterPh, 0, { message: 'rs.vPh' });
    max(p.waterPh, 14, { message: 'rs.vPh' });
    required(p.calendarStart, {
      message: 'rs.day1',
      when: ({ valueOf }) => valueOf(p.calendarId) !== '',
    });
  });
  protected readonly roomRun = new EditorRun();

  protected async saveRoom(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.f, async () => {
      const d = this.model();
      const id = this.isNew() ? uniqueId(slugify(d.name), this.allIds().rooms) : d.id;
      const parsed = Room.safeParse(toRoom({ ...d, id }));
      if (!parsed.success) return void this.roomRun.errors.set(issueLines(parsed.error.issues));
      await this.roomRun.run(
        () => this.api.put('rooms', parsed.data),
        () => {
          if (this.isNew()) void this.router.navigate(['/setup/rooms', id]);
        },
      );
    });
  }

  protected async deleteRoom(): Promise<void> {
    const r = this.room();
    if (!r || !confirm(this.lang.t('rs.deleteRoomAsk', { name: r.name }))) return;
    await this.roomRun.run(
      () => this.api.remove('rooms', r.id),
      () => void this.router.navigate(['/setup']),
    );
  }

  // ── sub-editors ──────────────────────────────────────────────────────────
  protected readonly editing = signal<Editing>(null);
  protected edit(kind: NonNullable<Editing>['kind'], id: string | null): void {
    this.editing.set({ kind, id });
  }
  protected isEditing(kind: NonNullable<Editing>['kind'], id: string | null): boolean {
    const e = this.editing();
    return !!e && e.kind === kind && e.id === id;
  }
  protected readonly editingPot = computed(() => this.find(this.pots(), 'pot'));
  protected readonly editingProbe = computed(() => this.find(this.probes(), 'probe'));
  protected readonly editingActuator = computed(() => this.find(this.actuators(), 'actuator'));
  protected readonly editingSchedule = computed(() =>
    this.find(
      this.schedules().map((r) => r.schedule),
      'schedule',
    ),
  );
  private find<T extends { id: string }>(list: readonly T[], kind: NonNullable<Editing>['kind']): T | null {
    const e = this.editing();
    return e?.kind === kind && e.id ? (list.find((x) => x.id === e.id) ?? null) : null;
  }
  protected potName(id: string | null): string {
    return id ? (this.pots().find((p) => p.id === id)?.name ?? id) : this.lang.t('room.tent');
  }
}
