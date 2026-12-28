import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BxButton } from '@voidbrain/bricks/components';
import type { Actuator, FeedView, OperatingMode, Phase, Pot, Probe } from '@grover/contracts';
import { SUPPLY_TANKS, TANK_PUMP, TANK_ROLES, isPlantClosed, isPump, tankColour } from '@grover/contracts/kinds';
import { Clock } from '../clock';
import { Hub, type FeedPreview, type Snapshot } from '../hub';
import { Language } from '../language';
import { AlertLines } from './alert-lines';
import { PumpControl } from './pump-control';
import { probeTile, type Tile } from './tiles';
import { TimedSwitch } from './timed-switch';

type RoomView = Snapshot['rooms'][number];

/** One tent: its own probes, the tanks, each pot with its feed, switches and manual pump runs. */
@Component({
  selector: 'gr-room-card',
  imports: [AlertLines, BxButton, NgTemplateOutlet, RouterLink, PumpControl, TimedSwitch],
  templateUrl: './room-card.html',
  styleUrl: './room-card.scss',
})
export class RoomCard {
  protected readonly hub = inject(Hub);
  private readonly clock = inject(Clock);
  protected readonly lang = inject(Language);
  readonly room = input.required<RoomView>();

  protected readonly modes: OperatingMode[] = ['normal', 'silent', 'off'];
  protected readonly agent = computed(() => this.hub.agentFor(this.room()));
  protected readonly online = computed(() => this.hub.connected() && !!this.agent()?.online);
  protected readonly phase = computed(() => this.room().phase?.phase ?? null);
  protected readonly canAct = computed(() => this.online() && this.room().mode === 'normal');

  private readonly snap = this.hub.snapshot;
  private readonly probes = computed(() =>
    (this.snap()?.probes ?? []).filter((p) => p.roomId === this.room().id && p.enabled),
  );
  private readonly actuators = computed(() =>
    (this.snap()?.actuators ?? []).filter((a) => a.roomId === this.room().id && a.enabled),
  );

  protected readonly alerts = computed(() => (this.snap()?.alerts ?? []).filter((a) => a.roomId === this.room().id));

  /** Probes of the tent itself: air, and the shared pH/EC pair. */
  protected readonly tentTiles = computed(() =>
    this.probes()
      .filter((p) => p.potId === null && p.tank === null)
      .map((p) => this.tile(p, false)),
  );

  protected readonly tankTiles = computed(() => {
    const byRole = new Map(
      this.probes()
        .filter((p) => p.tank)
        .map((p) => [p.tank, p]),
    );
    return TANK_ROLES.flatMap((role) => {
      const p = byRole.get(role);
      if (!p) return [];
      const t = this.tile(p, false);
      return [
        {
          ...t,
          title: this.lang.tank(role),
          colour: role === 'mix' ? null : tankColour(this.room(), role),
          low: p.alertBelow !== null && t.value !== undefined && t.value < p.alertBelow,
        },
      ];
    });
  });

  protected readonly feedRunning = computed(() =>
    (this.snap()?.feeds ?? []).some(
      (f) => f.roomId === this.room().id && (f.state === 'planned' || f.state === 'started'),
    ),
  );

  protected timerFor(actuatorId: string) {
    return (this.snap()?.timers ?? []).find((t) => t.actuatorId === actuatorId) ?? null;
  }

  protected timerRemaining(dueAt: number): string {
    const mins = Math.max(1, Math.ceil((dueAt - this.clock.now()) / 60_000));
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m ? this.lang.t('room.timerHm', { h, m }) : this.lang.t('room.timerH', { h });
    }
    return this.lang.t('room.timerMin', { m: mins });
  }

  protected readonly pots = computed(() => {
    const all = this.probes();
    const shared = (kind: Probe['kind']) => all.find((p) => p.potId === null && p.tank === null && p.kind === kind);
    const feeds = this.snap()?.feeds ?? [];
    return (this.snap()?.pots ?? [])
      .filter((p) => p.roomId === this.room().id)
      .map((pot) => {
        const own = (kind: Probe['kind']) => all.find((p) => p.potId === pot.id && p.kind === kind);
        // Each pot is fed for its own plant's phase (F-013), so its readings are judged against it.
        const potPhase = this.snap()?.potPhases?.[pot.id] ?? null;
        const phase = potPhase?.phase ?? this.phase();
        const tiles: Tile[] = [];
        const level = own('water_level');
        if (level) tiles.push(this.tile(level, false, phase));
        for (const kind of ['ph', 'ec'] as const) {
          const p = own(kind) ?? shared(kind);
          if (p) tiles.push(this.tile(p, !own(kind), phase));
        }
        const temp = own('water_temperature');
        if (temp) tiles.push(this.tile(temp, false, phase));
        const strains = this.snap()?.strains ?? [];
        const breeders = this.snap()?.breeders ?? [];
        const plants = (this.snap()?.plants ?? [])
          .filter((p) => p.potId === pot.id && !isPlantClosed(p))
          .map((p) => {
            const strain = strains.find((s) => s.id === p.strainId);
            const breeder = breeders.find((b) => b.id === (p.breederId ?? strain?.breederId));
            const facts = [
              this.lang.generation(p.generation),
              breeder?.name,
              strain?.sativaPercent != null
                ? this.lang.t('gen.sativa', {
                    s: Math.round(strain.sativaPercent),
                    i: 100 - Math.round(strain.sativaPercent),
                  })
                : null,
              strain?.thcPercent != null ? `THC ${this.lang.num(strain.thcPercent)} %` : null,
            ].filter(Boolean);
            return {
              id: p.id,
              name: p.name,
              strain: strain?.name ?? null,
              facts: facts.join(' · '),
              generation: p.generation,
              canBloom: !p.bloomOn,
              canFlush: !!p.bloomOn && !p.flushOn,
            };
          });
        return {
          pot,
          plants,
          phaseLabel: potPhase
            ? this.lang.t('room.phaseDay', { phase: potPhase.phase.name, day: potPhase.day }) +
              (potPhase.source === 'plant'
                ? ''
                : this.lang.t(potPhase.plantId ? 'room.phaseNoStart' : 'room.phaseTent'))
            : null,
          tiles,
          lastFeed: feeds.find((f) => f.potId === pot.id) ?? null,
          loop: this.actuators().find((a) => a.potId === pot.id && a.kind === 'water_loop') ?? null,
          canFeed: this.actuators().some((a) => a.potId === pot.id && a.kind === 'pump_transfer'),
        };
      });
  });

  protected readonly switches = computed(() => this.actuators().filter((a) => !isPump(a.kind)));
  protected readonly pumps = computed(() => this.actuators().filter((a) => isPump(a.kind)));
  /** A supply pump's nutrient colour: the tank it draws from (F-017). */
  protected pumpColour(a: Actuator): string | null {
    const tank = SUPPLY_TANKS.find((t) => TANK_PUMP[t] === a.kind);
    return tank ? tankColour(this.room(), tank) : null;
  }

  protected readonly agentLabel = computed(() => {
    const a = this.agent();
    if (!this.hub.connected()) return this.lang.t('room.hubDown');
    if (!a) return this.lang.t('room.noAgent');
    const agent = a.agentId;
    if (!a.online) return this.lang.t('room.agentOffline', { agent, ago: this.lang.ago(a.lastSeen, this.clock.now()) });
    return this.lang.t(a.configCurrent ? 'room.agentOnline' : 'room.agentApplying', { agent });
  });

  protected readonly previews = signal<Record<string, FeedPreview | 'loading'>>({});

  private tile(probe: Probe, shared: boolean, phase: Phase | null = this.phase()): Tile {
    return probeTile(probe, {
      latest: this.hub.latest(),
      unit: this.snap()?.probeKinds[probe.kind].unit ?? '',
      now: this.clock.now(),
      phase,
      shared,
      ago: (at, now) => this.lang.ago(at, now),
    });
  }

  /** What the mode allows to switch on: everything in normal, lights in silent, nothing when off. Off is always allowed. */
  protected canSwitchOn(a: Actuator): boolean {
    const mode = this.room().mode;
    return mode === 'normal' || (mode === 'silent' && a.kind === 'light');
  }

  /** Plants growing elsewhere, ready to go into a free pot. */
  protected readonly nursery = computed(() =>
    (this.snap()?.plants ?? []).filter((p) => p.potId === null && !isPlantClosed(p)),
  );
  protected readonly placeChoice = signal<Record<string, string>>({});

  protected async cuttings(plantId: string, name: string): Promise<void> {
    const answer = prompt(this.lang.t('room.cuttingsAsk', { name }), '4');
    if (answer === null) return;
    const count = Number(answer);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      this.hub.lastError.set(this.lang.t('room.cuttingsError'));
      return;
    }
    await this.hub.takeCuttings(plantId, count);
  }

  protected async harvest(plantId: string, name: string): Promise<void> {
    if (confirm(this.lang.t('room.harvestAsk', { name }))) await this.hub.harvest(plantId);
  }

  protected async endPlant(plantId: string, name: string): Promise<void> {
    if (confirm(this.lang.t('room.endAsk', { name }))) await this.hub.endPlant(plantId);
  }

  protected async place(pot: Pot): Promise<void> {
    // A remembered choice may be stale (the plant was placed elsewhere): fall back to the first one available.
    const wanted = this.placeChoice()[pot.id];
    const plantId = this.nursery().some((p) => p.id === wanted) ? wanted : this.nursery()[0]?.id;
    if (plantId) await this.hub.place(pot.id, plantId);
    this.placeChoice.update((m) => {
      const { [pot.id]: _drop, ...rest } = m;
      return rest;
    });
  }

  protected choose(potId: string, plantId: string): void {
    this.placeChoice.update((m) => ({ ...m, [potId]: plantId }));
  }

  /** "Light: 12 h from 06:00 · Late bloom of NL5xHaze gen 2", or null on the tent's own schedules. */
  protected readonly lightLabel = computed(() => {
    const l = this.room().light;
    if (!l) return this.room().lightFallback ? this.lang.t('room.lightFallback') : null;
    const plant = l.plantId ? (this.snap()?.plants ?? []).find((p) => p.id === l.plantId)?.name : null;
    const when =
      l.rule.kind === 'dark'
        ? this.lang.t('room.lightDark')
        : l.hours >= 24
          ? this.lang.t('room.lightAllDay')
          : this.lang.t('room.lightFrom', { h: l.hours, from: l.rule.from ?? '' });
    const origin = plant
      ? this.lang.t('room.lightOf', { plant }) + (l.picked ? '' : this.lang.t('room.lightAdvanced'))
      : this.lang.t('room.phaseTent');
    return this.lang.t('room.light', { when, phase: l.phaseName, origin });
  });

  protected async bloom(plantId: string, name: string): Promise<void> {
    if (confirm(this.lang.t('room.bloomAsk', { name }))) await this.hub.markBloom(plantId);
  }

  protected async flush(plantId: string, name: string): Promise<void> {
    if (confirm(this.lang.t('room.flushAsk', { name }))) await this.hub.markFlush(plantId);
  }

  protected busy(key: string): boolean {
    return this.hub.busy().has(key);
  }

  protected feedLabel(f: FeedView): string {
    const when = this.lang.ago(f.finishedAt ?? f.requestedAt, this.clock.now());
    const message = f.message;
    switch (f.state) {
      case 'planned':
      case 'started':
        return this.lang.t('feed.now', { message });
      case 'done':
        return f.batchLiters
          ? this.lang.t('feed.doneL', { when, liters: this.lang.num(f.batchLiters) })
          : this.lang.t('feed.done', { when });
      case 'aborted':
        return this.lang.t('feed.aborted', { when, message });
      case 'refused':
        return this.lang.t('feed.refused', { when, message });
    }
  }

  protected async preview(pot: Pot): Promise<void> {
    this.previews.update((m) => ({ ...m, [pot.id]: 'loading' }));
    try {
      const p = await this.hub.feedPreview(pot.id);
      this.previews.update((m) => ({ ...m, [pot.id]: p }));
    } catch {
      this.previews.update((m) => {
        const { [pot.id]: _drop, ...rest } = m;
        return rest;
      });
    }
  }

  protected closePreview(pot: Pot): void {
    this.previews.update((m) => {
      const { [pot.id]: _drop, ...rest } = m;
      return rest;
    });
  }

  protected previewLines(p: FeedPreview): string[] {
    if (!p.ok) return [];
    const order = [
      ['water', 'water'],
      ['grow', 'grow'],
      ['micro', 'micro'],
      ['bloom', 'bloom'],
      ['ripen', 'ripen'],
      ['phDown', 'ph_down'],
    ] as const;
    return order
      .filter(([k]) => (p.ml[k] ?? 0) > 0)
      .map(([k, role]) => `${this.lang.tank(role)}: ${this.lang.num(p.ml[k]!)} mL`);
  }

  protected async feed(pot: Pot): Promise<void> {
    this.closePreview(pot);
    await this.hub.feed(pot.id);
  }
}
