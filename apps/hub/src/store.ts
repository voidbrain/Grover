import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import {
  Actuation,
  ApiScope,
  type ApiClient,
  Actuator,
  actuatorPins,
  AgentStatus,
  CALIBRATION_PROTOCOL,
  DEFAULT_TANK_COLOURS,
  Calendar,
  Phase,
  Pot,
  Probe,
  Reading,
  Room,
  Schedule,
  Breeder,
  Id,
  Strain,
  Plant,
  isPlantClosed,
  type ActuationSource,
  type Alert,
  type HubText,
  NervNoticeAlert,
  NoticeWords,
  type PushSubscribeRequest,
  type NervNotice,
  type FeedView,
  type ProbeKind,
  type ReadingStats,
  type SupplyTankId,
  type TankRoleId,
} from '@grover/contracts';
import { z } from 'zod';

type Row = Record<string, SQLInputValue>;

/** A tent an agent lost, until it confirms that everything is off (B-043). */
export interface ReleasedTent {
  agentId: string;
  roomId: string;
  roomName: string;
  since: number;
}

/** A timed switch (F-028): `onDuring` until `dueAt`, then the hub reverts it. Closed ones keep their outcome. */
export interface SwitchTimer {
  id: number;
  actuatorId: string;
  roomId: string;
  onDuring: boolean;
  /** The state before the timed switch: the revert target of an actuator with no schedule. */
  beforeOn: boolean;
  dueAt: number;
  source: ActuationSource;
  createdAt: number;
  /** Reverts that could not reach the agent so far. */
  failures: number;
  closedAt: number | null;
  outcome: string | null;
}
/** How long after an agent stopped having an actuator its "off" still counts (B-042). */
export const LATE_EVENT_MS = 10 * 60_000;
/** How far ahead of the hub's clock such an "off" may be dated: two clocks never agree to the millisecond. */
const CLOCK_AHEAD_MS = 5000;
const bool = (v: unknown) => v === 1 || v === 1n;
const json = (v: unknown) => JSON.parse(String(v));
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * A tent's nutrient colours from their JSON column, validated key by key: an unreadable value, an unknown tank or a
 * bad colour is dropped (that tank shows its default), and the rest are kept.
 */
function readTankColours(raw: unknown): Room['tankColours'] {
  if (raw == null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(raw));
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object') return {};
  const out: Room['tankColours'] = {};
  for (const [k, v] of Object.entries(parsed)) {
    const one = Room.shape.tankColours.safeParse({ [k]: v });
    if (one.success) Object.assign(out, one.data);
  }
  return out;
}
/** Whether temperature probe `t` measures the solution of probe `p`: same pot, or the tent's shared one. */
const compensates = (t: Probe, p: Probe) =>
  t.kind === 'water_temperature' &&
  t.tank === null &&
  t.roomId === p.roomId &&
  (t.potId === null || t.potId === p.potId);

export class NotFound extends Error {}
/** A delete refused because something still refers to it. */
export class InUse extends Error {}
/** A save that refers to something that does not exist (or would make a loop). */
export class BadReference extends Error {}

/** All persistence for the hub. Everything that enters is validated with the shared contracts. */
export class Store {
  readonly db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }

  tx<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // ── calendars ──────────────────────────────────────────────────────────────
  listCalendars(): Calendar[] {
    return (this.db.prepare('SELECT * FROM calendars ORDER BY name').all() as Row[]).map((r) => ({
      id: String(r['id']),
      name: String(r['name']),
      phases: z.array(Phase).parse(json(r['phases'])),
    }));
  }
  getCalendar(id: string): Calendar | null {
    return this.listCalendars().find((c) => c.id === id) ?? null;
  }
  putCalendar(input: unknown): Calendar {
    const c = Calendar.parse(input);
    this.db
      .prepare(
        'INSERT INTO calendars (id, name, phases) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, phases = excluded.phases',
      )
      .run(c.id, c.name, JSON.stringify(c.phases));
    return c;
  }

  // ── rooms ──────────────────────────────────────────────────────────────────
  private room(r: Row): Room {
    return {
      id: String(r['id']),
      name: String(r['name']),
      agentId: r['agent_id'] == null ? null : String(r['agent_id']),
      mode: r['mode'] as Room['mode'],
      autoFeed: bool(r['auto_feed']),
      calendarId: r['calendar_id'] == null ? null : String(r['calendar_id']),
      calendarStart: r['calendar_start'] == null ? null : String(r['calendar_start']),
      mixEmptyLevel: Number(r['mix_empty_level']),
      mixSettleSeconds: Number(r['mix_settle_seconds']),
      feedCooldownMinutes: Number(r['feed_cooldown_minutes']),
      waterEc: Number(r['water_ec']),
      waterPh: Number(r['water_ph']),
      lightFrom: r['light_from'] as Room['lightFrom'],
      lightStart: String(r['light_start']),
      lightPlantId: r['light_plant_id'] == null ? null : String(r['light_plant_id']),
      tankColours: readTankColours(r['tank_colours']),
    };
  }
  listRooms(): Room[] {
    return (this.db.prepare('SELECT * FROM rooms ORDER BY name').all() as Row[]).map((r) => this.room(r));
  }
  getRoom(id: string): Room {
    const r = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound(`room ${id}`);
    return this.room(r);
  }
  roomForAgent(agentId: string): Room | null {
    const r = this.db.prepare('SELECT * FROM rooms WHERE agent_id = ?').get(agentId) as Row | undefined;
    return r ? this.room(r) : null;
  }
  putRoom(input: unknown): Room {
    const parsed = Room.parse(input);
    // Only colours that differ from the default are stored, whoever sends them (F-017).
    const r = {
      ...parsed,
      tankColours: Object.fromEntries(
        Object.entries(parsed.tankColours).filter(([t, c]) => c !== DEFAULT_TANK_COLOURS[t as SupplyTankId]),
      ),
    };
    this.db
      .prepare(
        `INSERT INTO rooms (id, name, agent_id, mode, auto_feed, calendar_id, calendar_start, mix_empty_level, mix_settle_seconds,
           feed_cooldown_minutes, water_ec, water_ph, light_from, light_start, light_plant_id, tank_colours)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, agent_id = excluded.agent_id, mode = excluded.mode, auto_feed = excluded.auto_feed,
           calendar_id = excluded.calendar_id, calendar_start = excluded.calendar_start, mix_empty_level = excluded.mix_empty_level,
           mix_settle_seconds = excluded.mix_settle_seconds, feed_cooldown_minutes = excluded.feed_cooldown_minutes,
           water_ec = excluded.water_ec, water_ph = excluded.water_ph, light_from = excluded.light_from,
           light_start = excluded.light_start, light_plant_id = excluded.light_plant_id, tank_colours = excluded.tank_colours`,
      )
      .run(
        r.id,
        r.name,
        r.agentId,
        r.mode,
        r.autoFeed ? 1 : 0,
        r.calendarId,
        r.calendarStart,
        r.mixEmptyLevel,
        r.mixSettleSeconds,
        r.feedCooldownMinutes,
        r.waterEc,
        r.waterPh,
        r.lightFrom,
        r.lightStart,
        r.lightPlantId,
        JSON.stringify(r.tankColours),
      );
    return r;
  }

  // ── pots ───────────────────────────────────────────────────────────────────
  listPots(roomId?: string): Pot[] {
    const rows = (
      roomId
        ? this.db.prepare('SELECT * FROM pots WHERE room_id = ? ORDER BY name').all(roomId)
        : this.db.prepare('SELECT * FROM pots ORDER BY name').all()
    ) as Row[];
    return rows.map((r) => ({
      id: String(r['id']),
      roomId: String(r['room_id']),
      name: String(r['name']),
      liters: Number(r['liters']),
      feedLiters: Number(r['feed_liters']),
      litersPerCm: r['liters_per_cm'] == null ? null : Number(r['liters_per_cm']),
    }));
  }
  getPot(id: string): Pot {
    const pot = this.listPots().find((p) => p.id === id);
    if (!pot) throw new NotFound(`pot ${id}`);
    return pot;
  }
  putPot(input: unknown): Pot {
    const p = Pot.parse(input);
    this.db
      .prepare(
        `INSERT INTO pots (id, room_id, name, liters, feed_liters, liters_per_cm) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET room_id = excluded.room_id, name = excluded.name, liters = excluded.liters,
           feed_liters = excluded.feed_liters, liters_per_cm = excluded.liters_per_cm`,
      )
      .run(p.id, p.roomId, p.name, p.liters, p.feedLiters, p.litersPerCm);
    return p;
  }

  // ── probes ─────────────────────────────────────────────────────────────────
  private probe(r: Row): Probe {
    const row = {
      id: r['id'],
      roomId: r['room_id'],
      potId: r['pot_id'] ?? null,
      kind: r['kind'],
      name: r['name'],
      enabled: bool(r['enabled']),
      binding: json(r['binding']),
      tank: r['tank'] ?? null,
      alertBelow: r['alert_below'] ?? null,
      alertAbove: r['alert_above'] ?? null,
      calibration: r['calibration'] == null ? null : json(r['calibration']),
    };
    // A stored calibration the current rules refuse (e.g. one pH point) reads as none: the probe is then treated as
    // uncalibrated, never as calibrated wrongly.
    const parsed = Probe.safeParse(row);
    return parsed.success ? parsed.data : Probe.parse({ ...row, calibration: null });
  }
  listProbes(roomId?: string): Probe[] {
    const rows = (
      roomId
        ? this.db.prepare('SELECT * FROM probes WHERE room_id = ? ORDER BY name').all(roomId)
        : this.db.prepare('SELECT * FROM probes ORDER BY name').all()
    ) as Row[];
    return rows.map((r) => this.probe(r));
  }
  getProbe(id: string): Probe {
    const r = this.db.prepare('SELECT * FROM probes WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound(`probe ${id}`);
    return this.probe(r);
  }
  /**
   * The probe that reads `kind` for a pot: the pot's own, else the tent's shared one (no pot, no tank).
   * Level probes never fall back: a tent-wide level would say nothing about one pot.
   */
  potProbe(pot: Pot, kind: ProbeKind, opts: { includeDisabled?: boolean } = {}): Probe | null {
    const all = this.listProbes(pot.roomId).filter(
      (p) => p.kind === kind && (p.enabled || opts.includeDisabled) && p.tank === null,
    );
    const own = all.find((p) => p.potId === pot.id);
    if (own || kind === 'water_level') return own ?? null;
    return all.find((p) => p.potId === null) ?? null;
  }
  /**
   * An analog pH or EC probe (ADS1115) without calibration reads volts, not pH or mS/cm: it must not be used as a
   * measurement (F-004).
   */
  needsCalibration(p: Probe): boolean {
    if (p.binding.driver !== 'ads1115' || (p.kind !== 'ph' && p.kind !== 'ec')) return false;
    if (!p.calibration) return true;
    // An agent older than the calibration protocol does not apply it: its readings are still volts.
    const agentId = this.getRoom(p.roomId).agentId;
    const status = agentId ? this.listAgents().find((a) => a.id === agentId)?.status : null;
    return !!status && status.protocol < CALIBRATION_PROTOCOL;
  }
  /**
   * The probe's latest reading if it is a measurement in the probe's unit: not from an uncalibrated analog
   * probe, and not taken before its calibration last changed.
   */
  latestMeasurement(p: Probe): Reading | null {
    if (this.needsCalibration(p)) return null;
    const r = this.latestReading(p.id);
    return r && r.at >= (p.calibration?.calibratedAt ?? 0) ? r : null;
  }
  /** The water temperature probe for a probe's solution: the pot's own, else the tent's (no tank). */
  roomWaterTemp(p: Probe): string | null {
    const temps = this.listProbes(p.roomId).filter(
      (x) => x.kind === 'water_temperature' && x.enabled && x.tank === null,
    );
    return (temps.find((x) => x.potId === p.potId) ?? temps.find((x) => x.potId === null))?.id ?? null;
  }
  /** Level probes of the tent's tanks, by role. */
  tankProbes(roomId: string): Partial<Record<TankRoleId, Probe>> {
    const out: Partial<Record<TankRoleId, Probe>> = {};
    for (const p of this.listProbes(roomId)) if (p.tank && p.enabled && p.kind === 'water_level') out[p.tank] ??= p;
    return out;
  }
  putProbe(input: unknown): Probe {
    let p = Probe.parse(input);
    const before = this.db.prepare('SELECT * FROM probes WHERE id = ?').get(p.id) as Row | undefined;
    const old = before ? this.probe(before) : null;
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const points = (c: Probe['calibration']) => (c ? { ...c, calibratedAt: null } : null);
    if (p.calibration && old?.calibration && same(points(p.calibration), points(old.calibration))) {
      // Unchanged calibration: it no longer applies if the probe was rewired or changed kind.
      p =
        old.kind !== p.kind || !same(old.binding, p.binding)
          ? { ...p, calibration: null }
          : { ...p, calibration: { ...p.calibration, calibratedAt: old.calibration.calibratedAt } };
    } else if (p.calibration) {
      p = { ...p, calibration: { ...p.calibration, calibratedAt: Date.now() } };
    }
    const tempId = p.calibration?.tempProbeId;
    const t = tempId ? this.listProbes().find((x) => x.id === tempId) : undefined;
    if (p.calibration && tempId && (!t || !compensates(t, p))) {
      // A new choice must fit; a kept one that no longer fits (this probe moved pot or tent) is released, and the
      // points still hold. Temperature probes deleted or moved later: releaseTempProbe.
      if (tempId !== old?.calibration?.tempProbeId)
        throw new BadReference(
          `${tempId} cannot compensate ${p.name}: use a water temperature probe in the same pot or the tent's shared one`,
        );
      p = { ...p, calibration: { ...p.calibration, tempProbeId: null } };
    }
    this.db
      .prepare(
        `INSERT INTO probes (id, room_id, pot_id, kind, name, enabled, binding, tank, alert_below, alert_above, calibration)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET room_id = excluded.room_id, pot_id = excluded.pot_id, kind = excluded.kind, name = excluded.name,
           enabled = excluded.enabled, binding = excluded.binding, tank = excluded.tank, alert_below = excluded.alert_below,
           alert_above = excluded.alert_above, calibration = excluded.calibration`,
      )
      .run(
        p.id,
        p.roomId,
        p.potId,
        p.kind,
        p.name,
        p.enabled ? 1 : 0,
        JSON.stringify(p.binding),
        p.tank,
        p.alertBelow,
        p.alertAbove,
        p.calibration ? JSON.stringify(p.calibration) : null,
      );
    if (old?.kind === 'water_temperature') this.releaseTempProbe(p.id);
    return p;
  }
  /** Clears `tempProbeId` in calibrations that may no longer use this probe (deleted, moved); the points still hold. */
  private releaseTempProbe(tempId: string): void {
    const t = this.listProbes().find((x) => x.id === tempId) ?? null;
    for (const p of this.listProbes()) {
      if (p.calibration?.tempProbeId !== tempId || (t && compensates(t, p))) continue;
      this.db
        .prepare('UPDATE probes SET calibration = ? WHERE id = ?')
        .run(JSON.stringify({ ...p.calibration, tempProbeId: null }), p.id);
    }
  }

  // ── actuators ──────────────────────────────────────────────────────────────
  private actuator(r: Row): Actuator {
    return Actuator.parse({
      id: r['id'],
      roomId: r['room_id'],
      potId: r['pot_id'] ?? null,
      kind: r['kind'],
      name: r['name'],
      enabled: bool(r['enabled']),
      binding: json(r['binding']),
      maxRunMs: Number(r['max_run_ms']),
      mlPerSecond: r['ml_per_second'] == null ? null : Number(r['ml_per_second']),
    });
  }
  listActuators(roomId?: string): Actuator[] {
    const rows = (
      roomId
        ? this.db.prepare('SELECT * FROM actuators WHERE room_id = ? ORDER BY name').all(roomId)
        : this.db.prepare('SELECT * FROM actuators ORDER BY name').all()
    ) as Row[];
    return rows.map((r) => this.actuator(r));
  }
  getActuator(id: string): Actuator {
    const r = this.db.prepare('SELECT * FROM actuators WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound(`actuator ${id}`);
    return this.actuator(r);
  }
  putActuator(input: unknown): Actuator {
    const a = Actuator.parse(input);
    // One pin, one actuator: the agent refuses a config where two share one (a relay on a bridge's IN2).
    const mine = new Set(actuatorPins(a.binding));
    for (const other of this.listActuators(a.roomId))
      if (other.id !== a.id)
        for (const pin of actuatorPins(other.binding))
          if (mine.has(pin)) throw new BadReference(`${pin} is already used by ${other.name} (${other.id})`);
    this.db
      .prepare(
        `INSERT INTO actuators (id, room_id, pot_id, kind, name, enabled, binding, max_run_ms, ml_per_second) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET room_id = excluded.room_id, pot_id = excluded.pot_id, kind = excluded.kind, name = excluded.name,
           enabled = excluded.enabled, binding = excluded.binding, max_run_ms = excluded.max_run_ms, ml_per_second = excluded.ml_per_second`,
      )
      .run(
        a.id,
        a.roomId,
        a.potId,
        a.kind,
        a.name,
        a.enabled ? 1 : 0,
        JSON.stringify(a.binding),
        a.maxRunMs,
        a.mlPerSecond,
      );
    return a;
  }

  // ── schedules ──────────────────────────────────────────────────────────────
  listSchedules(): Schedule[] {
    return (this.db.prepare('SELECT * FROM schedules ORDER BY id').all() as Row[]).map((r) =>
      Schedule.parse({
        id: r['id'],
        target: json(r['target']),
        rule: json(r['rule']),
        enabled: bool(r['enabled']),
        days: r['days'] == null ? null : json(r['days']),
      }),
    );
  }
  /** Schedules whose target belongs to the room. */
  roomSchedules(roomId: string): Schedule[] {
    const probes = new Set(this.listProbes(roomId).map((p) => p.id));
    const actuators = new Set(this.listActuators(roomId).map((a) => a.id));
    return this.listSchedules().filter((s) =>
      s.target.type === 'probe' ? probes.has(s.target.probeId) : actuators.has(s.target.actuatorId),
    );
  }
  putSchedule(input: unknown): Schedule {
    const s = Schedule.parse(input);
    this.db
      .prepare(
        'INSERT INTO schedules (id, target, rule, enabled, days) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET target = excluded.target, rule = excluded.rule, enabled = excluded.enabled, days = excluded.days',
      )
      .run(
        s.id,
        JSON.stringify(s.target),
        JSON.stringify(s.rule),
        s.enabled ? 1 : 0,
        s.days ? JSON.stringify(s.days) : null,
      );
    return s;
  }

  /**
   * Deletes one entity. A pot takes its probes and actuators with it. Schedules that target a deleted probe or
   * actuator (directly, or through a deleted room or pot)
   * go with it, so no schedule points at nothing. A calendar still used by a room is refused by its foreign key.
   */
  deleteEntity(
    table: 'rooms' | 'pots' | 'probes' | 'actuators' | 'schedules' | 'calendars' | 'breeders' | 'strains' | 'plants',
    id: string,
  ): boolean {
    return this.tx(() => {
      if (table === 'strains') {
        const child = this.listStrains().find((s) => s.parentIds.includes(id));
        if (child) throw new InUse(`${child.name} lists it as a parent: change that first`);
      }
      const probes =
        table === 'probes'
          ? [id]
          : table === 'rooms'
            ? this.listProbes(id).map((p) => p.id)
            : table === 'pots'
              ? this.listProbes()
                  .filter((p) => p.potId === id)
                  .map((p) => p.id)
              : [];
      const actuators =
        table === 'actuators'
          ? [id]
          : table === 'rooms'
            ? this.listActuators(id).map((a) => a.id)
            : table === 'pots'
              ? this.listActuators()
                  .filter((a) => a.potId === id)
                  .map((a) => a.id)
              : [];
      // A pot's probes and pumps go with it: left behind without a pot, its pH/EC probes would become the
      // tent's shared pair and its feed pump an unassigned one.
      if (table === 'pots') {
        for (const p of probes) this.db.prepare('DELETE FROM probes WHERE id = ?').run(p);
        for (const a of actuators) this.db.prepare('DELETE FROM actuators WHERE id = ?').run(a);
      }
      const deleted = Number(this.db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id).changes) > 0;
      if (deleted) for (const p of probes) this.releaseTempProbe(p);
      if (deleted && (probes.length || actuators.length)) {
        for (const s of this.listSchedules()) {
          const t = s.target;
          if (
            (t.type === 'probe' && probes.includes(t.probeId)) ||
            (t.type === 'actuator' && actuators.includes(t.actuatorId))
          )
            this.db.prepare('DELETE FROM schedules WHERE id = ?').run(s.id);
        }
      }
      return deleted;
    });
  }

  /** Leaves the agent's room without one. */
  detachAgent(agentId: string): void {
    this.db.prepare('UPDATE rooms SET agent_id = NULL WHERE agent_id = ?').run(agentId);
  }
  /** Forgets an agent: its token stops working and its room is left without one. */
  deleteAgent(agentId: string): boolean {
    return this.tx(() => {
      this.detachAgent(agentId);
      return Number(this.db.prepare('DELETE FROM agents WHERE id = ?').run(agentId).changes) > 0;
    });
  }

  // ── breeders, strains, plants ──────────────────────────────────────────────
  listBreeders(): Breeder[] {
    return (this.db.prepare('SELECT * FROM breeders ORDER BY name').all() as Row[]).map((r) =>
      Breeder.parse({ id: r['id'], name: r['name'], website: r['website'] ?? null, notes: r['notes'] }),
    );
  }
  putBreeder(input: unknown): Breeder {
    const b = Breeder.parse(input);
    this.db
      .prepare(
        `INSERT INTO breeders (id, name, website, notes) VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, website = excluded.website, notes = excluded.notes`,
      )
      .run(b.id, b.name, b.website, b.notes);
    return b;
  }
  listStrains(): Strain[] {
    return (this.db.prepare('SELECT * FROM strains ORDER BY name').all() as Row[]).map((r) =>
      Strain.parse({
        id: r['id'],
        name: r['name'],
        breederId: r['breeder_id'] ?? null,
        parentIds: json(r['parent_ids']),
        sativaPercent: r['sativa_percent'] ?? null,
        thcPercent: r['thc_percent'] ?? null,
        cbdPercent: r['cbd_percent'] ?? null,
        floweringDays: r['flowering_days'] ?? null,
        autoflower: bool(r['autoflower']),
        notes: r['notes'],
      }),
    );
  }
  putStrain(input: unknown): Strain {
    const s = Strain.parse(input);
    const strains = this.listStrains();
    if (s.breederId && !this.listBreeders().some((b) => b.id === s.breederId))
      throw new BadReference(`unknown breeder ${s.breederId}`);
    for (const p of s.parentIds) if (!strains.some((x) => x.id === p)) throw new BadReference(`unknown strain ${p}`);
    // No loops in the ancestry: walk up from the new parents.
    const parentsOf = new Map(strains.map((x) => [x.id, x.parentIds]));
    parentsOf.set(s.id, s.parentIds);
    const stack = [...s.parentIds];
    const seen = new Set<string>();
    while (stack.length) {
      const id = stack.pop()!;
      if (id === s.id) throw new BadReference(`${s.name} would be its own ancestor`);
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(parentsOf.get(id) ?? []));
    }
    this.db
      .prepare(
        `INSERT INTO strains (id, name, breeder_id, parent_ids, sativa_percent, thc_percent, cbd_percent, flowering_days, autoflower, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, breeder_id = excluded.breeder_id, parent_ids = excluded.parent_ids,
           sativa_percent = excluded.sativa_percent, thc_percent = excluded.thc_percent, cbd_percent = excluded.cbd_percent,
           flowering_days = excluded.flowering_days, autoflower = excluded.autoflower, notes = excluded.notes`,
      )
      .run(
        s.id,
        s.name,
        s.breederId,
        JSON.stringify(s.parentIds),
        s.sativaPercent,
        s.thcPercent,
        s.cbdPercent,
        s.floweringDays,
        s.autoflower ? 1 : 0,
        s.notes,
      );
    return s;
  }
  listPlants(): Plant[] {
    return (this.db.prepare('SELECT * FROM plants ORDER BY name').all() as Row[]).map((r) =>
      Plant.parse({
        id: r['id'],
        name: r['name'],
        strainId: r['strain_id'] ?? null,
        breederId: r['breeder_id'] ?? null,
        generation: Number(r['generation']),
        motherId: r['mother_id'] ?? null,
        potId: r['pot_id'] ?? null,
        medium: r['medium'] ?? null,
        startedOn: r['started_on'] ?? null,
        trimmedOn: r['trimmed_on'] ?? null,
        bloomOn: r['bloom_on'] ?? null,
        flushOn: r['flush_on'] ?? null,
        placedOn: r['placed_on'] ?? null,
        harvestedOn: r['harvested_on'] ?? null,
        endedOn: r['ended_on'] ?? null,
        yieldGrams: r['yield_grams'] ?? null,
        notes: r['notes'],
      }),
    );
  }
  /** The plant growing in a pot now (neither harvested nor ended), if any. */
  plantInPot(potId: string): Plant | null {
    return this.listPlants().find((p) => p.potId === potId && !isPlantClosed(p)) ?? null;
  }
  putPlant(input: unknown): Plant {
    const p = Plant.parse(input);
    if (p.strainId && !this.listStrains().some((x) => x.id === p.strainId))
      throw new BadReference(`unknown strain ${p.strainId}`);
    if (p.breederId && !this.listBreeders().some((x) => x.id === p.breederId))
      throw new BadReference(`unknown breeder ${p.breederId}`);
    if (p.motherId && !this.listPlants().some((x) => x.id === p.motherId))
      throw new BadReference(`unknown mother plant ${p.motherId}`);
    if (p.potId && !this.listPots().some((x) => x.id === p.potId)) throw new BadReference(`unknown pot ${p.potId}`);
    // A pot holds one growing plant (F-013); a harvested or ended plant keeps its pot as history.
    if (p.potId && !isPlantClosed(p)) {
      const other = this.listPlants().find((x) => x.potId === p.potId && !isPlantClosed(x) && x.id !== p.id);
      if (other) throw new BadReference(`${p.potId} already holds ${other.name}: harvest it, end it or move it first`);
    }
    this.db
      .prepare(
        `INSERT INTO plants (id, name, strain_id, breeder_id, generation, mother_id, pot_id, medium, started_on, trimmed_on, bloom_on,
           flush_on, harvested_on, ended_on, yield_grams, notes, placed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, strain_id = excluded.strain_id, breeder_id = excluded.breeder_id,
           generation = excluded.generation, mother_id = excluded.mother_id, pot_id = excluded.pot_id, medium = excluded.medium,
           started_on = excluded.started_on, trimmed_on = excluded.trimmed_on, bloom_on = excluded.bloom_on,
           flush_on = excluded.flush_on, harvested_on = excluded.harvested_on, ended_on = excluded.ended_on, yield_grams = excluded.yield_grams, notes = excluded.notes,
           placed_on = excluded.placed_on`,
      )
      .run(
        p.id,
        p.name,
        p.strainId,
        p.breederId,
        p.generation,
        p.motherId,
        p.potId,
        p.medium,
        p.startedOn,
        p.trimmedOn,
        p.bloomOn,
        p.flushOn,
        p.harvestedOn,
        p.endedOn,
        p.yieldGrams,
        p.notes,
        p.placedOn,
      );
    return p;
  }

  // ── agents ─────────────────────────────────────────────────────────────────
  /** Creates (or rotates) an agent's token. The token is returned once and only its hash is stored. */
  issueAgentToken(agentId: string): string {
    const token = randomBytes(24).toString('base64url');
    this.db
      .prepare(
        'INSERT INTO agents (id, token_hash, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET token_hash = excluded.token_hash',
      )
      .run(agentId, sha256(token), Date.now());
    return token;
  }
  checkAgentToken(agentId: string, token: string): boolean {
    const r = this.db.prepare('SELECT token_hash FROM agents WHERE id = ?').get(agentId) as Row | undefined;
    if (!r) return false;
    const a = Buffer.from(String(r['token_hash']), 'hex');
    const b = Buffer.from(sha256(token), 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }
  // ── API clients ────────────────────────────────────────────────────────────
  /**
   * Creates (or replaces) the token of an API and MCP client (B-031). Returned once; only its hash is stored.
   * `token` is given only by the browser tests' dev stack, which must know it before the hub starts.
   */
  issueApiToken(name: string, scope: ApiScope, token = randomBytes(32).toString('base64url')): string {
    if (token.length < 32) throw new Error('an API token has at least 32 characters');
    this.db
      .prepare(
        'INSERT INTO api_tokens (name, token_hash, scope, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET token_hash = excluded.token_hash, scope = excluded.scope, created_at = excluded.created_at',
      )
      .run(Id.parse(name), sha256(token), ApiScope.parse(scope), Date.now());
    return token;
  }
  /** The client a token belongs to, or null. Looked up by hash: the token itself is never compared or stored. */
  apiClient(token: string): ApiClient | null {
    const r = this.db.prepare('SELECT name, scope FROM api_tokens WHERE token_hash = ?').get(sha256(token)) as
      Row | undefined;
    return r ? { name: String(r['name']), scope: ApiScope.parse(r['scope']) } : null;
  }
  listAgents(): { id: string; lastSeen: number | null; status: AgentStatus | null }[] {
    return (this.db.prepare('SELECT id, last_seen, last_status FROM agents ORDER BY id').all() as Row[]).map((r) => ({
      id: String(r['id']),
      lastSeen: r['last_seen'] == null ? null : Number(r['last_seen']),
      status: r['last_status'] == null ? null : AgentStatus.parse(json(r['last_status'])),
    }));
  }
  /**
   * Tents agents lost without confirming yet that everything is off (B-043), newest first; all, or one agent's.
   * Without those whose warning the owner dismissed.
   */
  releasedTents(agentId?: string): ReleasedTent[] {
    return (
      this.db
        .prepare('SELECT * FROM released_tents WHERE dismissed = 0 AND (? IS NULL OR agent_id = ?) ORDER BY since DESC')
        .all(agentId ?? null, agentId ?? null) as Row[]
    ).map((r) => ({
      agentId: String(r['agent_id']),
      roomId: String(r['room_id']),
      roomName: String(r['room_name']),
      since: Number(r['since']),
    }));
  }
  /** Whether the hub recorded that this agent lost a tent and has not confirmed, dismissed or not. */
  lostTent(agentId: string): boolean {
    return this.db.prepare('SELECT 1 FROM released_tents WHERE agent_id = ?').get(agentId) !== undefined;
  }
  /** The agent confirmed that everything is off. */
  forgetReleasedTents(agentId: string): void {
    this.db.prepare('DELETE FROM released_tents WHERE agent_id = ?').run(agentId);
  }
  /** The owner dismissed the warning. False when there was none. */
  dismissReleasedTents(agentId: string): boolean {
    const sql = 'UPDATE released_tents SET dismissed = 1 WHERE agent_id = ? AND dismissed = 0';
    return Number(this.db.prepare(sql).run(agentId).changes) > 0;
  }
  /**
   * Why an agent whose key did not match is not let in (B-043): `refused`, a key that was replaced or an agent that was
   * deleted; `unknown`, an id this hub has no trace of; `noAgents`, a hub that knows no agent at all and may have lost
   * its list, whatever it remembers of deletions.
   */
  refusalOf(agentId: string): 'refused' | 'unknown' | 'noAgents' {
    const has = (sql: string, ...args: string[]) => this.db.prepare(sql).get(...args) !== undefined;
    if (!has('SELECT 1 FROM agents LIMIT 1')) return 'noAgents';
    const known = has(
      'SELECT 1 FROM agents WHERE id = ? UNION SELECT 1 FROM deleted_agents WHERE id = ?',
      agentId,
      agentId,
    );
    return known ? 'refused' : 'unknown';
  }
  recordAgentStatus(agentId: string, status: AgentStatus): void {
    this.db
      .prepare('UPDATE agents SET last_seen = ?, last_status = ? WHERE id = ?')
      .run(Date.now(), JSON.stringify(status), agentId);
  }
  touchAgent(agentId: string): void {
    this.db.prepare('UPDATE agents SET last_seen = ? WHERE id = ?').run(Date.now(), agentId);
  }

  // ── telemetry ──────────────────────────────────────────────────────────────
  /** Whether the probe, actuator or feed is in a room of the agent; false for an unknown id too (B-036). */
  agentOwns(agentId: string, table: 'probes' | 'actuators' | 'feeds', id: string): boolean {
    return (
      this.db
        .prepare(`SELECT 1 FROM ${table} t JOIN rooms r ON r.id = t.room_id WHERE t.id = ? AND r.agent_id = ?`)
        .get(id, agentId) !== undefined
    );
  }
  /** When the agent last stopped having the probe, actuator or feed's tent, as the hub recorded it; null if it never had it. */
  ownershipEnded(agentId: string, table: 'probes' | 'actuators' | 'feeds', id: string): number | null {
    const r = (
      table === 'feeds'
        ? this.db
            .prepare(
              `SELECT MAX(p.ended_at) AS ended_at FROM past_ownership p JOIN feeds f ON f.room_id = p.id
               WHERE p.kind = 'rooms' AND f.id = ? AND p.agent_id = ?`,
            )
            .get(id, agentId)
        : this.db
            .prepare('SELECT MAX(ended_at) AS ended_at FROM past_ownership WHERE kind = ? AND id = ? AND agent_id = ?')
            .get(table, id, agentId)
    ) as Row;
    return r['ended_at'] == null ? null : Number(r['ended_at']);
  }
  /**
   * Whether an actuation of an actuator the agent had until `endedAt` still counts (B-042): only an "off" that closes
   * the actuator's latest stored actuation, an "on" stored from this agent, and arrives at most `LATE_EVENT_MS` after
   * the end. The agent's time alone proves nothing: it could date a new event back. Nor may it be more than
   * `CLOCK_AHEAD_MS` ahead of the hub's clock, or the "off" would hide what the new owner does next (`actuatorOn`).
   */
  closesOwnOn(agentId: string, a: Actuation, endedAt: number): boolean {
    const now = Date.now();
    if (a.state !== 'off' || a.at > now + CLOCK_AHEAD_MS || now > endedAt + LATE_EVENT_MS) return false;
    const last = this.db
      .prepare('SELECT state, at, agent_id FROM actuations WHERE actuator_id = ? ORDER BY at DESC, id DESC LIMIT 1')
      .get(a.actuatorId) as Row | undefined;
    if (last?.['state'] !== 'on' || last['agent_id'] !== agentId) return false;
    const sinceOn = a.at - Number(last['at']);
    return sinceOn >= 0 && (a.ranMs ?? 0) <= sinceOn;
  }
  /** Whether this very actuation is already stored from the agent (or from before migration 16, which names none). */
  hasActuation(agentId: string, a: Actuation): boolean {
    return (
      this.db
        .prepare(
          'SELECT 1 FROM actuations WHERE actuator_id = ? AND at = ? AND state = ? AND (agent_id = ? OR agent_id IS NULL)',
        )
        .get(a.actuatorId, a.at, a.state, agentId) !== undefined
    );
  }
  /**
   * Stores a reading the agent made with calibration `calibratedAt` (null: none) only if that is the probe's current
   * calibration: a reading made before the agent had a new calibration (or after it was removed) is in other units.
   */
  acceptReading(reading: Reading, calibratedAt: number | null): boolean {
    const r = this.db.prepare('SELECT * FROM probes WHERE id = ?').get(reading.probeId) as Row | undefined;
    // The calibration as the agent's config has it: the same rules as getProbe (a refused one is none).
    if (r && (this.probe(r).calibration?.calibratedAt ?? null) !== calibratedAt) return false;
    return this.addReading(reading);
  }
  /** Idempotent: a replayed reading returns false. */
  addReading(input: unknown): boolean {
    const r = Reading.parse(input);
    return (
      Number(
        this.db
          .prepare('INSERT OR IGNORE INTO readings (probe_id, at, value) VALUES (?, ?, ?)')
          .run(r.probeId, r.at, r.value).changes,
      ) > 0
    );
  }
  /**
   * The probe's readings in the range, oldest first. Past `limit`, the range is cut into at most `limit` equal time
   * buckets and each keeps its newest reading, so the answer still spans the whole range and ends at the newest one.
   */
  readings(probeId: string, since: number, until = Number.MAX_SAFE_INTEGER, limit = 5000): Reading[] {
    const span = this.db
      .prepare(
        'SELECT COUNT(*) AS n, MIN(at) AS first, MAX(at) AS last FROM readings WHERE probe_id = ? AND at >= ? AND at <= ?',
      )
      .get(probeId, since, until) as Row;
    const rows =
      Number(span['n']) <= limit
        ? this.db
            .prepare('SELECT * FROM readings WHERE probe_id = ? AND at >= ? AND at <= ? ORDER BY at')
            .all(probeId, since, until)
        : this.db
            .prepare(
              `SELECT probe_id, MAX(at) AS at, value FROM readings WHERE probe_id = ? AND at >= ? AND at <= ?
               GROUP BY CAST((at - ?) / ? AS INTEGER) ORDER BY at`,
            )
            .all(
              probeId,
              since,
              until,
              Number(span['first']),
              Math.floor((Number(span['last']) - Number(span['first'])) / limit) + 1,
            );
    return (rows as Row[]).map((r) => ({
      probeId: String(r['probe_id']),
      at: Number(r['at']),
      value: Number(r['value']),
    }));
  }
  /** Count, min, average and max of every stored reading of the probe in the range (B-028); null when there is none. */
  readingStats(probeId: string, since: number, until = Number.MAX_SAFE_INTEGER): ReadingStats | null {
    const r = this.db
      .prepare(
        'SELECT COUNT(*) AS n, MIN(value) AS min, AVG(value) AS avg, MAX(value) AS max FROM readings WHERE probe_id = ? AND at >= ? AND at <= ?',
      )
      .get(probeId, since, until) as Row;
    return Number(r['n'])
      ? { n: Number(r['n']), min: Number(r['min']), avg: Number(r['avg']), max: Number(r['max']) }
      : null;
  }
  /**
   * Keeps one reading per probe per clock hour (UTC; the hour's first) of the readings taken before `before`, and
   * deletes the rest. Returns how many it deleted. Idempotent; a replayed old reading goes on the next run.
   */
  downsampleReadings(before: number): number {
    return Number(
      this.db
        .prepare(
          `DELETE FROM readings WHERE at < ? AND (probe_id, at) NOT IN (
             SELECT probe_id, MIN(at) FROM readings WHERE at < ? GROUP BY probe_id, at / 3600000)`,
        )
        .run(before, before).changes,
    );
  }
  latestReadings(): Reading[] {
    return (
      this.db.prepare('SELECT probe_id, MAX(at) AS at, value FROM readings GROUP BY probe_id').all() as Row[]
    ).map((r) => ({ probeId: String(r['probe_id']), at: Number(r['at']), value: Number(r['value']) }));
  }
  latestReading(probeId: string): Reading | null {
    const r = this.db.prepare('SELECT * FROM readings WHERE probe_id = ? ORDER BY at DESC LIMIT 1').get(probeId) as
      Row | undefined;
    return r ? { probeId, at: Number(r['at']), value: Number(r['value']) } : null;
  }
  /** Idempotent: a replayed actuation returns false. `agentId`: the agent that reported it. */
  addActuation(input: unknown, agentId: string | null = null): boolean {
    const a = Actuation.parse(input);
    const res = this.db
      .prepare(
        'INSERT OR IGNORE INTO actuations (actuator_id, state, at, ran_ms, source, command_id, agent_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(a.actuatorId, a.state, a.at, a.ranMs, a.source, a.commandId, agentId);
    return Number(res.changes) > 0;
  }
  actuations(since: number, actuatorId?: string, limit = 500): Actuation[] {
    const rows = (
      actuatorId
        ? this.db
            .prepare('SELECT * FROM actuations WHERE at >= ? AND actuator_id = ? ORDER BY at DESC LIMIT ?')
            .all(since, actuatorId, limit)
        : this.db.prepare('SELECT * FROM actuations WHERE at >= ? ORDER BY at DESC LIMIT ?').all(since, limit)
    ) as Row[];
    return rows.map((r) => ({
      actuatorId: String(r['actuator_id']),
      state: r['state'] as 'on' | 'off',
      at: Number(r['at']),
      ranMs: r['ran_ms'] == null ? null : Number(r['ran_ms']),
      source: r['source'] as Actuation['source'],
      commandId: r['command_id'] == null ? null : String(r['command_id']),
    }));
  }
  /** Whether the actuator's latest recorded actuation left it on (off when none). */
  actuatorOn(actuatorId: string): boolean {
    const r = this.db
      .prepare('SELECT state FROM actuations WHERE actuator_id = ? ORDER BY at DESC LIMIT 1')
      .get(actuatorId) as Row | undefined;
    return r?.['state'] === 'on';
  }
  addFault(agentId: string, at: number, subject: string, message: string): boolean {
    return (
      Number(
        this.db
          .prepare('INSERT OR IGNORE INTO faults (agent_id, at, subject, message) VALUES (?, ?, ?, ?)')
          .run(agentId, at, subject, message).changes,
      ) > 0
    );
  }
  faults(since: number): { agentId: string; at: number; subject: string; message: string }[] {
    return (this.db.prepare('SELECT * FROM faults WHERE at >= ? ORDER BY at DESC LIMIT 200').all(since) as Row[]).map(
      (r) => ({
        agentId: String(r['agent_id']),
        at: Number(r['at']),
        subject: String(r['subject']),
        message: String(r['message']),
      }),
    );
  }

  // ── feeds ──────────────────────────────────────────────────────────────────
  private feed(r: Row): FeedView {
    const num = (k: string) => (r[k] == null ? null : Number(r[k]));
    return {
      feedId: String(r['id']),
      roomId: String(r['room_id']),
      potId: String(r['pot_id']),
      source: r['source'] as FeedView['source'],
      state: r['state'] as FeedView['state'],
      message: String(r['message']),
      requestedAt: Number(r['requested_at']),
      finishedAt: num('finished_at'),
      batchLiters: num('batch_liters'),
      ml: r['ml'] == null ? null : (json(r['ml']) as Record<string, number>),
      ecBefore: num('ec_before'),
      phBefore: num('ph_before'),
      ecAfter: num('ec_after'),
      phAfter: num('ph_after'),
      potLitersBefore: num('pot_liters_before'),
      expectedEc: num('expected_ec'),
      expectedPh: num('expected_ph'),
    };
  }
  addFeed(f: FeedView): void {
    this.db
      .prepare(
        `INSERT INTO feeds (id, room_id, pot_id, source, state, message, requested_at, finished_at, batch_liters, ml, ec_before, ph_before,
           pot_liters_before, expected_ec, expected_ph)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        f.feedId,
        f.roomId,
        f.potId,
        f.source,
        f.state,
        f.message,
        f.requestedAt,
        f.finishedAt,
        f.batchLiters,
        f.ml ? JSON.stringify(f.ml) : null,
        f.ecBefore,
        f.phBefore,
        f.potLitersBefore,
        f.expectedEc,
        f.expectedPh,
      );
  }
  getFeed(feedId: string): FeedView | null {
    const r = this.db.prepare('SELECT * FROM feeds WHERE id = ?').get(feedId) as Row | undefined;
    return r ? this.feed(r) : null;
  }
  /** Moves a feed on; a finished state is final (a late `step` after `aborted` changes nothing). */
  updateFeed(feedId: string, state: FeedView['state'], message: string, at: number): FeedView | null {
    const final = state === 'done' || state === 'aborted' || state === 'refused';
    this.db
      .prepare(
        `UPDATE feeds SET state = ?, message = ?, finished_at = CASE WHEN ? THEN ? ELSE finished_at END
         WHERE id = ? AND state NOT IN ('done', 'aborted', 'refused')`,
      )
      .run(state, message, final ? 1 : 0, at, feedId);
    return this.getFeed(feedId);
  }
  feeds(since: number, potId?: string, limit = 200): FeedView[] {
    const rows = (
      potId
        ? this.db
            .prepare('SELECT * FROM feeds WHERE requested_at >= ? AND pot_id = ? ORDER BY requested_at DESC LIMIT ?')
            .all(since, potId, limit)
        : this.db
            .prepare('SELECT * FROM feeds WHERE requested_at >= ? ORDER BY requested_at DESC LIMIT ?')
            .all(since, limit)
    ) as Row[];
    return rows.map((r) => this.feed(r));
  }
  /** A feed still waiting for its "after" reading, finished at least `mixMs` before `at`. */
  feedsAwaitingAfter(potId: string, kind: 'ec' | 'ph', at: number, mixMs: number): FeedView[] {
    const col = kind === 'ec' ? 'ec_after' : 'ph_after';
    return (
      this.db
        .prepare(`SELECT * FROM feeds WHERE pot_id = ? AND state = 'done' AND ${col} IS NULL AND finished_at <= ?`)
        .all(potId, at - mixMs) as Row[]
    ).map((r) => this.feed(r));
  }
  setFeedAfter(feedId: string, kind: 'ec' | 'ph', value: number): void {
    this.db.prepare(`UPDATE feeds SET ${kind === 'ec' ? 'ec_after' : 'ph_after'} = ? WHERE id = ?`).run(value, feedId);
  }
  /** Finished feeds with readings on both sides, for the dosing model. */
  feedSamples(roomId: string, limit = 50): FeedView[] {
    return (
      this.db
        .prepare(`SELECT * FROM feeds WHERE room_id = ? AND state = 'done' ORDER BY requested_at DESC LIMIT ?`)
        .all(roomId, limit) as Row[]
    ).map((r) => this.feed(r));
  }
  /** Feeds not yet finished, in a room or anywhere. */
  openFeeds(roomId?: string): FeedView[] {
    const rows = (
      roomId
        ? this.db.prepare("SELECT * FROM feeds WHERE state IN ('planned', 'started') AND room_id = ?").all(roomId)
        : this.db.prepare("SELECT * FROM feeds WHERE state IN ('planned', 'started')").all()
    ) as Row[];
    return rows.map((r) => this.feed(r));
  }
  lastFeedAt(potId: string): number | null {
    const r = this.db
      .prepare(`SELECT MAX(requested_at) AS at FROM feeds WHERE pot_id = ? AND state != 'refused'`)
      .get(potId) as Row | undefined;
    return r?.['at'] == null ? null : Number(r['at']);
  }

  // ── timed switches (F-028) ─────────────────────────────────────────────────
  addTimer(t: Omit<SwitchTimer, 'id' | 'failures' | 'closedAt' | 'outcome'>): SwitchTimer {
    const res = this.db
      .prepare(
        'INSERT INTO switch_timers (actuator_id, room_id, on_during, before_on, due_at, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(t.actuatorId, t.roomId, t.onDuring ? 1 : 0, t.beforeOn ? 1 : 0, t.dueAt, t.source, t.createdAt);
    return { ...t, id: Number(res.lastInsertRowid), failures: 0, closedAt: null, outcome: null };
  }
  /** Open timers, soonest first; of one room or one actuator when given. */
  openTimers(filter: { roomId?: string; actuatorId?: string } = {}): SwitchTimer[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM switch_timers WHERE closed_at IS NULL AND (? IS NULL OR room_id = ?) AND (? IS NULL OR actuator_id = ?) ORDER BY due_at',
      )
      .all(filter.roomId ?? null, filter.roomId ?? null, filter.actuatorId ?? null, filter.actuatorId ?? null) as Row[];
    return rows.map((r) => this.timer(r));
  }
  getTimer(id: number): SwitchTimer {
    const r = this.db.prepare('SELECT * FROM switch_timers WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound(`timer ${id}`);
    return this.timer(r);
  }
  closeTimer(id: number, at: number, outcome: string): void {
    this.db
      .prepare('UPDATE switch_timers SET closed_at = ?, outcome = ? WHERE id = ? AND closed_at IS NULL')
      .run(at, outcome, id);
  }
  timerFailed(id: number): number {
    this.db.prepare('UPDATE switch_timers SET failures = failures + 1 WHERE id = ?').run(id);
    return this.getTimer(id).failures;
  }
  private timer(r: Row): SwitchTimer {
    return {
      id: Number(r['id']),
      actuatorId: String(r['actuator_id']),
      roomId: String(r['room_id']),
      onDuring: Number(r['on_during']) === 1,
      beforeOn: Number(r['before_on']) === 1,
      dueAt: Number(r['due_at']),
      source: r['source'] as ActuationSource,
      createdAt: Number(r['created_at']),
      failures: Number(r['failures']),
      closedAt: r['closed_at'] == null ? null : Number(r['closed_at']),
      outcome: r['outcome'] == null ? null : String(r['outcome']),
    };
  }

  // ── alerts ─────────────────────────────────────────────────────────────────
  /** Raises an alert; false when it was already active (nothing new to tell). */
  raiseAlert(a: Alert): boolean {
    const text = a.text ? JSON.stringify(a.text) : null;
    const res = this.db
      .prepare(
        'INSERT OR IGNORE INTO alerts (key, room_id, pot_id, level, message, text, since) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(a.key, a.roomId, a.potId, a.level, a.message, text, a.since);
    if (Number(res.changes) > 0) return true;
    this.db
      .prepare('UPDATE alerts SET message = ?, text = ?, level = ? WHERE key = ?')
      .run(a.message, text, a.level, a.key);
    return false;
  }
  /** Clears an alert; returns it when it was active. */
  clearAlert(key: string): Alert | null {
    const found = this.alerts().find((a) => a.key === key) ?? null;
    if (found) this.db.prepare('DELETE FROM alerts WHERE key = ?').run(key);
    return found;
  }
  alerts(): Alert[] {
    return (this.db.prepare('SELECT * FROM alerts ORDER BY since DESC').all() as Row[]).map((r) => ({
      key: String(r['key']),
      roomId: String(r['room_id']),
      potId: r['pot_id'] == null ? null : String(r['pot_id']),
      level: r['level'] as Alert['level'],
      message: String(r['message']),
      ...(r['text'] == null ? {} : { text: JSON.parse(String(r['text'])) as HubText }),
      since: Number(r['since']),
    }));
  }

  // ── NERV's reads of the alerts (F-008-T05) ─────────────────────────────────
  nervLastRead(): number | null {
    const r = this.db.prepare('SELECT last_read_at FROM nerv_reads WHERE id = 1').get() as Row | undefined;
    return r ? Number(r['last_read_at']) : null;
  }
  setNervLastRead(at: number): void {
    this.db
      .prepare('INSERT INTO nerv_reads (id, last_read_at) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET last_read_at = ?')
      .run(at, at);
  }
  addNervNotice(n: Omit<NervNotice, 'id'>): NervNotice {
    const res = this.db
      .prepare('INSERT INTO nerv_notices (at, kind, last_read_at, alerts) VALUES (?, ?, ?, ?)')
      .run(n.at, n.kind, n.lastReadAt, JSON.stringify(n.alerts));
    return { ...n, id: Number(res.lastInsertRowid) };
  }
  /** The notices given for the outage after NERV's read at `lastReadAt`, or all of them; oldest first. */
  nervNotices(lastReadAt?: number): NervNotice[] {
    const rows = (
      lastReadAt === undefined
        ? this.db.prepare('SELECT * FROM nerv_notices ORDER BY id').all()
        : this.db.prepare('SELECT * FROM nerv_notices WHERE last_read_at = ? ORDER BY id').all(lastReadAt)
    ) as Row[];
    return rows.map((r) => ({
      id: Number(r['id']),
      at: Number(r['at']),
      kind: r['kind'] as NervNotice['kind'],
      lastReadAt: Number(r['last_read_at']),
      alerts: z.array(NervNoticeAlert).parse(JSON.parse(String(r['alerts']))),
    }));
  }

  // ── Web Push subscriptions (F-008-T07) ─────────────────────────────────────
  /** Adds a device's subscription, or replaces it (a new language or keys for the same endpoint). */
  putPushSubscription(sub: PushSubscribeRequest, at: number): void {
    this.db
      .prepare(
        `INSERT INTO push_subscriptions (endpoint, p256dh, auth, lang, words, created_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang,
         words = excluded.words`,
      )
      .run(sub.endpoint, sub.keys.p256dh, sub.keys.auth, sub.lang, JSON.stringify(sub.words), at);
  }
  pushSubscriptions(): PushSubscribeRequest[] {
    return (this.db.prepare('SELECT * FROM push_subscriptions ORDER BY created_at').all() as Row[]).map((r) => ({
      endpoint: String(r['endpoint']),
      keys: { p256dh: String(r['p256dh']), auth: String(r['auth']) },
      lang: String(r['lang']),
      words: NoticeWords.parse(JSON.parse(String(r['words']))),
    }));
  }
  deletePushSubscription(endpoint: string): void {
    this.db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }
}
