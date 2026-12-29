import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { Aedes } from 'aedes';
import {
  AgentCommand,
  AgentConfig,
  AgentEvent,
  AgentStatus,
  CommandAck,
  Id,
  PROTOCOL_VERSION,
  REFUSED_CODE,
  configHash,
  confirmsNoTent,
  noTentConfig,
  parseTopic,
  topics,
  type AgentView,
} from '@grover/contracts';
import type { Bus } from './events.ts';
import type { ReleasedTent, Store } from './store.ts';

type CommandBody = AgentCommand extends infer C ? (C extends AgentCommand ? Omit<C, 'id'> : never) : never;

export class AgentOffline extends Error {}
export class CommandTimeout extends Error {}

type Refusal = ReturnType<Store['refusalOf']>;

/** The new agent of `roomId` waits for `agentId`. `unsure`: it has not said yet whether it runs the tent already. */
interface Hold {
  roomId: string;
  agentId: string;
  unsure: boolean;
}

/** By its own word: it was told "no tent" and is off, or it has no settings. */
const runsNothing = (agentId: string, status: AgentStatus) =>
  confirmsNoTent(agentId, status) || (status.configHash === null && !status.active.length);

/** How long a connected agent that lost its tent may take to confirm before the owner is told (B-043). */
export const CONFIRM_MS = 10_000;
/** An agent the hub never knew counts as "keeps asking" once its refusals span this long. */
const KEEPS_ASKING_MS = 30_000;
/** How long an agent may run a tent the hub has no record of before it is told "no tent": as for a refused key. */
const NO_RECORD_MS = 10 * 60_000;
/** Refusals this old are over: the agent was given a new key, powered down, or gave up. */
const REFUSAL_OVER_MS = 2 * 60_000;
/** Unknown agents watched at once, so made-up names cannot fill the alerts. */
const MAX_REFUSED = 10;
/** Dropped events of one agent about one subject are logged as faults at most `MAX_DROP_FAULTS` times in this long (B-044). */
const DROP_FAULT_MS = 60 * 60_000;
const MAX_DROP_FAULTS = 3;
/** Subjects of one agent whose dropped events are logged within `DROP_FAULT_MS`. */
const MAX_DROP_SUBJECTS = 20;

/**
 * The hub side of the MQTT protocol: an embedded broker, agent authentication and
 * topic authorisation, telemetry intake, retained configs and request/ack commands.
 */
export class AgentLink {
  private broker!: Aedes;
  private server!: Server;
  private readonly online = new Set<string>();
  /** Agents that said what they run since they connected: a stored status may be from before a hub restart. */
  private readonly heard = new Set<string>();
  private readonly configHashes = new Map<string, string>();
  private readonly pending = new Map<string, { resolve: (ack: CommandAck) => void; timer: NodeJS.Timeout }>();
  private readonly store: Store;
  private readonly bus: Bus;
  private readonly opts: { timezone: string; commandTimeoutMs: number };

  constructor(store: Store, bus: Bus, opts: { timezone: string; commandTimeoutMs: number }) {
    this.store = store;
    this.bus = bus;
    this.opts = opts;
  }

  async listen(host: string, port: number): Promise<number> {
    // Tents lost before this start: their new agents may be running already, and are not stopped for it.
    for (const r of this.store.releasedTents()) this.seenReleases.add(`${r.agentId} ${r.roomId} ${r.since}`);
    this.broker = await Aedes.createBroker({
      authenticate: (client, username, password, done) => {
        try {
          const ok =
            !!username &&
            client.id === username &&
            !!password &&
            this.store.checkAgentToken(username, password.toString());
          if (ok) return done(null, true);
          const why = this.store.refusalOf(client.id);
          this.refused(client.id, why);
          // An agent refused for long switches everything off, so only a certain refusal says so (B-043).
          const returnCode = why === 'refused' ? REFUSED_CODE : 4;
          done(Object.assign(new Error('bad credentials'), { returnCode }) as never, false);
        } catch (err) {
          // The hub's own failure is not a refusal.
          console.error(err);
          done(Object.assign(new Error('the hub failed'), { returnCode: 3 }) as never, false);
        }
      },
      authorizePublish: (client, packet, done) => {
        const t = parseTopic(packet.topic);
        const ok =
          !!client &&
          !!t &&
          t.agentId === client.id &&
          (t.kind === 'status' || t.kind === 'events' || t.kind === 'acks');
        if (!ok) return done(new Error(`not allowed: ${packet.topic}`));
        if (t.kind !== 'events') return done(null);
        // An event is stored before the broker confirms it (QoS 1): when the write fails the agent is dropped without
        // a confirmation and sends it again from its outbox (B-045).
        let failed: Error | null = null;
        try {
          this.handle(client.id, packet.topic, packet.payload.toString());
        } catch (err) {
          console.error('hub: an event of', client.id, 'was not stored:', err);
          failed = err instanceof Error ? err : new Error(String(err));
        }
        done(failed);
      },
      authorizeSubscribe: (client, sub, done) => {
        const t = parseTopic(sub.topic);
        const ok = !!client && !!t && t.agentId === client.id && (t.kind === 'config' || t.kind === 'commands');
        done(ok ? null : new Error(`not allowed: ${sub.topic}`), ok ? sub : null);
      },
    });
    this.broker.on('client', (client) => {
      // Each step on its own: a failed write must not keep the agent from getting its config.
      this.online.add(client.id);
      this.guarded('forget refusals', () => this.forgetRefusals(client.id));
      this.guarded('touch agent', () => this.store.touchAgent(client.id));
      this.guarded('hold idle', () => this.holdIdle(client.id));
      this.guarded('start wait', () => this.startWait(client.id));
      this.guarded('emit agent', () => this.emitAgent(client.id));
    });
    // Only once the broker has handed over what waited for the agent: a config published before that is handed over
    // twice, and the agent's answer to the first copy can make the broker drop it (B-057).
    this.broker.on('clientReady', (client) => {
      this.guarded('publish config', () => void this.publishConfig(client.id));
    });
    this.broker.on('clientDisconnect', (client) => {
      this.online.delete(client.id);
      this.heard.delete(client.id);
      this.guarded('end wait', () => this.endWait(client.id));
      this.guarded('end holds', () => this.endHolds(client.id));
      this.guarded('emit agent', () => this.emitAgent(client.id));
    });
    // Events are handled before they are confirmed (authorizePublish); the status and the acks, and an agent's last
    // will, here.
    this.broker.on('publish', (packet, client) => {
      if (!client || parseTopic(packet.topic)?.kind === 'events') return;
      this.guarded('handle a message', () => this.handle(client.id, packet.topic, packet.payload.toString()));
    });

    this.server = createServer(this.broker.handle as never);
    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(port, host, () => resolve());
    });
    const address = this.server.address();
    return typeof address === 'object' && address ? address.port : port;
  }

  async close(): Promise<void> {
    for (const p of this.pending.values()) clearTimeout(p.timer);
    for (const t of this.confirmTimers) clearTimeout(t);
    for (const r of this.refusals.values()) clearTimeout(r.over);
    for (const w of this.waits.values()) clearTimeout(w.timer);
    await new Promise<void>((r) => this.broker.close(() => r()));
    await new Promise<void>((r) => this.server.close(() => r()));
  }

  /** Drops a connected agent (after its token was revoked or rotated). */
  disconnect(agentId: string): void {
    // `clients` is public in aedes but missing from its type definitions.
    (this.broker as unknown as { clients: Record<string, { close(): void } | undefined> }).clients[agentId]?.close();
  }

  isOnline(agentId: string): boolean {
    return this.online.has(agentId);
  }

  view(agentId: string): AgentView {
    const a = this.store.listAgents().find((x) => x.id === agentId);
    const status = a?.status ?? null;
    return {
      agentId,
      roomId: this.store.roomForAgent(agentId)?.id ?? null,
      online: this.online.has(agentId),
      lastSeen: a?.lastSeen ?? null,
      status,
      configCurrent:
        !!status &&
        (status.configHash === this.configHashes.get(agentId) ||
          (!this.store.roomForAgent(agentId) && confirmsNoTent(agentId, status))),
    };
  }

  views(): AgentView[] {
    return this.store.listAgents().map((a) => this.view(a.id));
  }

  // ── agents without their tent (B-043) ────────────────────────────────────
  /** Told whenever what the owner should know about an agent may have changed (the alerts, `Alerts.watch`). */
  private onAgent: (agent: AgentView) => void = () => {};
  setAgentWatcher(fn: (agent: AgentView) => void): void {
    this.onAgent = fn;
  }

  /** Tents whose new agent waits, each with the connected agents that have not confirmed yet that they are off. */
  private readonly holds: Hold[] = [];
  private readonly confirmTimers = new Set<NodeJS.Timeout>();
  /** Tents lost that were already looked at, so each is held at most once: a new agent that started is not stopped. */
  private readonly seenReleases = new Set<string>();

  /** The agent a tent's new agent waits for, if any: until then it gets no settings and so starts nothing. */
  heldBy(roomId: string): string | null {
    return this.holds.find((h) => h.roomId === roomId)?.agentId ?? null;
  }
  isHolding(agentId: string): boolean {
    return this.holds.some((h) => h.agentId === agentId);
  }

  /** Looks for tents that agents lost since the last look: called after every change to the setup. */
  private noteReleases(): void {
    const released = this.store.releasedTents();
    const keys = new Set(released.map((r) => `${r.agentId} ${r.roomId} ${r.since}`));
    for (const key of this.seenReleases) if (!keys.has(key)) this.seenReleases.delete(key);
    this.dropHolds((h) => !released.some((r) => r.roomId === h.roomId && r.agentId === h.agentId));
    for (const r of released) {
      const key = `${r.agentId} ${r.roomId} ${r.since}`;
      if (this.seenReleases.has(key)) continue;
      this.seenReleases.add(key);
      // It got nothing but "no tent" while it had this one, and has confirmed that: nothing to wait for.
      const last = this.view(r.agentId).status;
      const told = this.configHashes.get(r.agentId) === configHash(noTentConfig(r.agentId));
      if (told && last && confirmsNoTent(r.agentId, last)) {
        this.store.forgetReleasedTents(r.agentId);
        continue;
      }
      if (this.online.has(r.agentId)) this.hold(r);
      this.onAgent(this.view(r.agentId));
    }
  }

  private dropHolds(over: (h: Hold) => boolean): void {
    const kept = this.holds.filter((h) => !over(h));
    this.holds.splice(0, this.holds.length, ...kept);
  }

  private hold(r: ReleasedTent, unsure = false): void {
    this.dropHolds((h) => h.roomId === r.roomId && h.agentId === r.agentId);
    this.holds.push({ roomId: r.roomId, agentId: r.agentId, unsure });
    const timer = setTimeout(() => {
      this.confirmTimers.delete(timer);
      this.guarded('confirm wait', () => this.onAgent(this.view(r.agentId)));
    }, CONFIRM_MS);
    this.confirmTimers.add(timer);
  }

  /**
   * An agent connected or said what it runs: while the old one is connected and has not confirmed, the new one waits.
   * One that already runs the tent is left alone. As long as the new one has not spoken since it connected, that is
   * not known: it is sent nothing at all, neither its settings nor "no tent".
   */
  private holdIdle(agentId: string): void {
    for (const r of this.store.releasedTents()) {
      const next = this.store.listRooms().find((room) => room.id === r.roomId)?.agentId;
      if (!next || (r.agentId !== agentId && next !== agentId)) continue;
      if (!this.online.has(r.agentId)) continue;
      const held = this.holds.find((h) => h.roomId === r.roomId && h.agentId === r.agentId);
      if (held && !held.unsure) continue;
      const heard = this.heard.has(next);
      if (heard && this.runsItsTent(next)) {
        if (!held) continue;
        this.dropHolds((h) => h === held);
      } else if (!held) this.hold(r, !heard);
      else if (heard) held.unsure = false;
      else continue;
      void this.publishConfig(next);
    }
  }

  /** By its last status: it runs settings, and not those of another tent it lost. */
  private runsItsTent(agentId: string): boolean {
    const status = this.view(agentId).status;
    return !!status && !runsNothing(agentId, status) && !this.store.lostTent(agentId);
  }

  /** The agent is off, gone or dismissed: the agents that waited for it get their settings. */
  private endHolds(agentId: string): void {
    const rooms = this.holds.filter((h) => h.agentId === agentId).map((h) => h.roomId);
    this.dropHolds((h) => h.agentId === agentId);
    for (const roomId of rooms) {
      if (this.heldBy(roomId)) continue; // another old agent has not confirmed yet
      const next = this.store.listRooms().find((r) => r.id === roomId)?.agentId;
      if (next) void this.publishConfig(next);
    }
  }

  /** The owner dismissed the warning that this agent may still be running. False when there was none. */
  dismissReleased(agentId: string): boolean {
    if (!this.store.dismissReleasedTents(agentId)) return false;
    this.endHolds(agentId);
    this.onAgent(this.view(agentId));
    return true;
  }

  /**
   * Takes the tent from a connected agent and waits a moment for it to confirm that everything is off, before it is
   * deleted: after that the hub cannot tell it anything.
   */
  async letGo(agentId: string): Promise<void> {
    if (!this.online.has(agentId)) return;
    this.store.detachAgent(agentId);
    this.endWait(agentId);
    this.publishAllConfigs();
    const isOff = () => {
      const status = this.view(agentId).status;
      return !this.store.lostTent(agentId) && !!status && confirmsNoTent(agentId, status);
    };
    const end = Date.now() + this.opts.commandTimeoutMs;
    while (this.online.has(agentId) && !isOff() && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
  }

  /** Agents other than the tent's own that could still drive its outputs: they lost it, or have no tent at all. */
  mayStillDrive(roomId: string): string[] {
    const own = this.store.listRooms().find((r) => r.id === roomId)?.agentId;
    const lost = this.store.releasedTents().filter((r) => r.roomId === roomId);
    const adrift = this.store
      .listAgents()
      .filter((a) => this.online.has(a.id) && !this.store.roomForAgent(a.id))
      .filter((a) => !a.status || !confirmsNoTent(a.id, a.status));
    return [...new Set([...lost.map((r) => r.agentId), ...adrift.map((a) => a.id)])].filter((id) => id !== own);
  }

  /**
   * Connected agents without a tent, of which the hub has no record that they lost one: an old backup may have been
   * restored. Until they say that they run nothing, they are not switched off at once but shown, and told "no tent"
   * after as long as a refused key gets. A new connection starts the wait again.
   */
  private readonly waits = new Map<string, { until: number; shown: boolean; timer: NodeJS.Timeout }>();

  isWaiting(agentId: string): boolean {
    return this.waits.get(agentId)?.shown ?? false;
  }

  private startWait(agentId: string): void {
    this.endWait(agentId);
    if (this.store.roomForAgent(agentId) || this.store.lostTent(agentId)) return;
    const timer = setTimeout(() => this.guarded('tell no tent', () => this.tellNoTent(agentId)), NO_RECORD_MS);
    this.waits.set(agentId, { until: Date.now() + NO_RECORD_MS, shown: false, timer });
  }

  private endWait(agentId: string): void {
    clearTimeout(this.waits.get(agentId)?.timer);
    this.waits.delete(agentId);
  }

  private tellNoTent(agentId: string): void {
    this.endWait(agentId);
    void this.publishConfig(agentId);
    this.onAgent(this.view(agentId));
  }

  /** What a waiting agent runs, by its own word: nothing, so it can be told at once, or a tent the hub knows not of. */
  private answerWait(agentId: string, status: AgentStatus): void {
    const wait = this.waits.get(agentId);
    if (!wait) return;
    if (runsNothing(agentId, status)) this.tellNoTent(agentId);
    else wait.shown = true;
  }

  /** Refused connections per agent since its last good one: when they began, why, and what ends the episode. */
  private readonly refusals = new Map<string, { since: number; why: Refusal | null; over: NodeJS.Timeout }>();

  /** Why this agent is being refused, once that is worth showing. */
  refusal(agentId: string): Refusal | null {
    return this.refusals.get(agentId)?.why ?? null;
  }

  private refused(agentId: string, why: Refusal): void {
    if (!Id.safeParse(agentId).success) return;
    const known = why !== 'unknown';
    const before = this.refusals.get(agentId);
    if (!before && !known && this.refusals.size >= MAX_REFUSED) return;
    clearTimeout(before?.over);
    const since = before?.since ?? Date.now();
    const shown = !!before?.why || known || Date.now() - since >= KEEPS_ASKING_MS;
    const over = setInterval(() => {
      this.guarded('end refusals', () => {
        // An older agent asks once and runs on: while the hub knows no agent at all, its alert stays.
        if (this.store.refusalOf(agentId) === 'noAgents') return;
        this.forgetRefusals(agentId);
        this.onAgent(this.view(agentId));
      });
    }, REFUSAL_OVER_MS);
    over.unref();
    this.refusals.set(agentId, { since, why: shown ? why : null, over });
    if (shown) this.onAgent(this.view(agentId));
  }

  private forgetRefusals(agentId: string): void {
    clearTimeout(this.refusals.get(agentId)?.over);
    this.refusals.delete(agentId);
  }

  /** The last config problem recorded per agent, so a refused config is recorded once. */
  private readonly configFaults = new Map<string, string>();
  /** Adjusts a config before it is sent (the light following the grow calendar, F-007). */
  private adjust: (config: AgentConfig) => AgentConfig = (c) => c;
  setConfigAdjuster(fn: (config: AgentConfig) => AgentConfig): void {
    this.adjust = fn;
  }

  /**
   * Builds the config an agent runs on. Null when the agent is not attached to a room, or when the stored setup does
   * not make a valid config (two actuators on one pin, saved before that was checked): that is recorded as a fault and
   * nothing is sent, so the agent keeps the config it has. Never throws: it runs on connect and on a timer.
   */
  buildConfig(agentId: string): AgentConfig | null {
    const room = this.store.roomForAgent(agentId);
    if (!room) return null;
    const parsed = AgentConfig.safeParse({
      protocol: PROTOCOL_VERSION,
      agentId,
      roomId: room.id,
      mode: room.mode,
      probes: this.store.listProbes(room.id),
      actuators: this.store.listActuators(room.id),
      schedules: this.store.roomSchedules(room.id),
      timers: this.store
        .openTimers({ roomId: room.id })
        .map((t) => ({ actuatorId: t.actuatorId, on: t.onDuring, until: t.dueAt })),
      timezone: this.opts.timezone,
      issuedAt: Date.now(),
    });
    if (!parsed.success) {
      const at = Date.now();
      const message = `not sent: ${parsed.error.issues.map((i) => i.message).join('; ')}`;
      // The agent runs an older config: the dashboard must not call it current.
      this.configHashes.delete(agentId);
      // Once per problem, not on every publish (every connect, timer tick and save would repeat it).
      if (this.configFaults.get(agentId) !== message) {
        this.configFaults.set(agentId, message);
        if (this.store.addFault(agentId, at, 'config', message))
          this.bus.emit({ type: 'fault', agentId, subject: 'config', message, at });
      }
      return null;
    }
    this.configFaults.delete(agentId);
    return this.adjust(parsed.data);
  }

  /**
   * Publishes (retained) the current config. Call after anything an agent runs on changes. An agent without a tent, or
   * whose tent another one still has to let go, is told so in plain terms: it switches everything off (B-043). One
   * whose loss of a tent is not on record waits first (`waits`), and nothing is left retained for it meanwhile; so
   * does one that has a tent but has not said yet whether it runs it (`holdIdle`).
   */
  publishConfig(agentId: string): Promise<void> {
    const room = this.store.roomForAgent(agentId);
    if (room && this.waits.has(agentId)) this.endWait(agentId);
    const holds = this.holds.filter((h) => h.roomId === room?.id);
    const unsure = holds.length > 0 && holds.every((h) => h.unsure);
    const unknown = !room && !this.store.lostTent(agentId) && (this.waits.has(agentId) || !this.online.has(agentId));
    if (unsure || unknown) {
      this.configHashes.delete(agentId);
      return this.send(agentId, topics.config(agentId), '', true, 1);
    }
    const config = !room || holds.length ? noTentConfig(agentId) : this.buildConfig(agentId);
    if (!config) return Promise.resolve();
    this.configHashes.set(agentId, configHash(config));
    return this.send(agentId, topics.config(agentId), JSON.stringify(config), true, 1);
  }

  /** Per agent, the last config or command handed to the broker. */
  private readonly outbound = new Map<string, Promise<void>>();

  /**
   * Hands a config or command to the broker once the one before it is queued (F-032): a retained publish takes an
   * extra async step in aedes, so a command published right after it overtook it and aedes dropped the agent ("no
   * such packet"). In this order the agent also applies a config before the command that follows it.
   */
  private send(agentId: string, topic: string, payload: string, retain: boolean, qos: 0 | 1): Promise<void> {
    const sent = (this.outbound.get(agentId) ?? Promise.resolve()).then(
      () =>
        new Promise<void>((resolve) =>
          this.broker.publish({ cmd: 'publish', topic, payload: Buffer.from(payload), qos, retain, dup: false }, () =>
            resolve(),
          ),
        ),
    );
    this.outbound.set(agentId, sent);
    return sent;
  }

  publishAllConfigs(): void {
    this.noteReleases();
    for (const [agentId, w] of this.waits) if (Date.now() >= w.until) this.endWait(agentId);
    const waiting = [...this.waits.keys()];
    for (const a of this.store.listAgents()) void this.publishConfig(a.id);
    for (const agentId of waiting) if (!this.waits.has(agentId)) this.onAgent(this.view(agentId)); // it has a tent now
  }

  /** Sends a command and waits for the agent's ack. */
  async command(agentId: string, body: CommandBody): Promise<CommandAck> {
    if (!this.online.has(agentId)) throw new AgentOffline(`agent ${agentId} is offline`);
    const cmd = AgentCommand.parse({ ...body, id: randomUUID() });
    const ack = new Promise<CommandAck>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(cmd.id);
        reject(new CommandTimeout(`agent ${agentId} did not answer within ${this.opts.commandTimeoutMs} ms`));
      }, this.opts.commandTimeoutMs);
      this.pending.set(cmd.id, { resolve, timer });
    });
    // A command is QoS 0 (B-039): the broker keeps none for a dropped agent, so one the hub has given up on (its timeout
    // told the user it failed) never runs when the agent reconnects. Stop all is QoS 1 (owner, 2026-12-21): turning
    // everything off late is safe, and it must reach an agent that was gone.
    void this.send(agentId, topics.commands(agentId), JSON.stringify(cmd), false, cmd.kind === 'stop_all' ? 1 : 0);
    return ack;
  }

  /** Per agent, when a dropped event was last logged as a fault, by subject (B-044). */
  private readonly droppedLogged = new Map<string, Map<string, { since: number; count: number }>>();

  /**
   * Logs a dropped event as a fault: at most `MAX_DROP_FAULTS` per agent and subject per `DROP_FAULT_MS`, and for at
   * most `MAX_DROP_SUBJECTS` subjects of one agent in that time, so a misbehaving agent cannot fill the fault list. The
   * first ones are kept, with their reasons. Only a fault that was stored counts: a write that fails throws, and the
   * event comes again (B-045); a copy of one already stored changes nothing.
   */
  private logDrop(agentId: string, at: number, subject: string, message: string): void {
    const now = Date.now();
    const logged = this.droppedLogged.get(agentId) ?? new Map<string, { since: number; count: number }>();
    this.droppedLogged.set(agentId, logged);
    for (const [s, e] of logged) if (now - e.since >= DROP_FAULT_MS) logged.delete(s);
    const entry = logged.get(subject);
    if (entry ? entry.count >= MAX_DROP_FAULTS : logged.size >= MAX_DROP_SUBJECTS) return;
    if (!this.store.addFault(agentId, at, subject, message)) return;
    if (entry) entry.count += 1;
    else logged.set(subject, { since: now, count: 1 });
    this.bus.emit({ type: 'fault', agentId, subject, message, at });
  }

  private handle(agentId: string, topic: string, payload: string): void {
    const t = parseTopic(topic);
    if (!t) return;
    let data: unknown;
    try {
      data = JSON.parse(payload);
    } catch {
      return;
    }
    if (t.kind === 'status') {
      const status = AgentStatus.safeParse(data);
      if (!status.success) return;
      this.store.recordAgentStatus(agentId, status.data);
      if (status.data.state === 'online' && this.confirmsRelease(agentId, status.data)) {
        this.store.forgetReleasedTents(agentId);
        this.endHolds(agentId);
      }
      if (status.data.state === 'online') {
        this.heard.add(agentId);
        this.holdIdle(agentId);
        this.answerWait(agentId, status.data);
      }
      this.emitAgent(agentId);
    } else if (t.kind === 'acks') {
      const ack = CommandAck.safeParse(data);
      if (!ack.success) return;
      const p = this.pending.get(ack.data.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(ack.data.id);
      p.resolve(ack.data);
    } else if (t.kind === 'events') {
      const parsed = AgentEvent.safeParse(data);
      if (!parsed.success) return;
      const ev = parsed.data;
      this.store.touchAgent(agentId);
      // The broker keeps an agent on its own topics; the ids inside an event must be of its own rooms too (B-036).
      const about =
        ev.type === 'reading'
          ? {
              table: 'probes' as const,
              subject: `probe ${ev.reading.probeId}`,
              id: ev.reading.probeId,
              at: ev.reading.at,
            }
          : ev.type === 'actuation'
            ? {
                table: 'actuators' as const,
                subject: `actuator ${ev.actuation.actuatorId}`,
                id: ev.actuation.actuatorId,
                at: ev.actuation.at,
              }
            : ev.type === 'feed'
              ? { table: 'feeds' as const, subject: `feed ${ev.feedId}`, id: ev.feedId, at: ev.at }
              : null;
      if (about && !this.store.agentOwns(agentId, about.table, about.id)) {
        // It may have had it until a moment ago, deleted or moved while its event was on the way (B-042).
        const endedAt = this.store.ownershipEnded(agentId, about.table, about.id);
        if (ev.type === 'actuation' && endedAt !== null) {
          if (this.store.hasActuation(agentId, ev.actuation)) return;
          if (this.store.closesOwnOn(agentId, ev.actuation, endedAt)) {
            this.store.addActuation(ev.actuation, agentId);
            this.bus.emit({ type: 'actuation', actuation: ev.actuation });
            return;
          }
        }
        const message =
          endedAt === null
            ? `${ev.type} event dropped: not in a room of this agent`
            : `late ${ev.type} event dropped: not in a room of this agent since ${new Date(endedAt).toISOString()}`;
        this.logDrop(agentId, about.at, about.subject, message);
        return;
      }
      // Inserts are idempotent, so a replay after an outage is stored and announced once.
      if (ev.type === 'reading') {
        if (this.store.acceptReading(ev.reading, ev.calibratedAt))
          this.bus.emit({ type: 'reading', reading: ev.reading });
      } else if (ev.type === 'actuation') {
        if (this.store.addActuation(ev.actuation, agentId))
          this.bus.emit({ type: 'actuation', actuation: ev.actuation });
      } else if (ev.type === 'feed') {
        const before = this.store.getFeed(ev.feedId);
        if (!before) return;
        const state = ev.state === 'step' ? 'started' : ev.state;
        const after = this.store.updateFeed(ev.feedId, state, ev.message, ev.at);
        // A replayed event after the feed finished changes nothing and is not announced again.
        if (after && (after.state !== before.state || after.message !== before.message))
          this.bus.emit({ type: 'feed', feed: after });
      } else if (this.store.addFault(agentId, ev.at, ev.subject, ev.message)) {
        this.bus.emit({ type: 'fault', agentId, subject: ev.subject, message: ev.message, at: ev.at });
      }
    }
  }

  /**
   * The agent runs what it was sent after it lost the tent: nothing and all off, or another tent's settings with
   * nothing of the old tent on.
   */
  private confirmsRelease(agentId: string, status: AgentStatus): boolean {
    if (!this.store.lostTent(agentId)) return false;
    if (confirmsNoTent(agentId, status)) return true;
    const room = this.store.roomForAgent(agentId);
    return (
      !!room &&
      !this.heldBy(room.id) &&
      status.configHash === this.configHashes.get(agentId) &&
      status.active.every((id) => this.store.agentOwns(agentId, 'actuators', id))
    );
  }

  /**
   * Runs what the hub does on its own (a message, a connection, a timer): a failed database call is logged and the
   * hub carries on, since nothing there has a caller to tell (B-045).
   */
  private guarded(what: string, fn: () => void): void {
    try {
      fn();
    } catch (err) {
      console.error(`hub: ${what} failed:`, err);
    }
  }

  private emitAgent(agentId: string): void {
    this.bus.emit({ type: 'agent', agent: this.view(agentId) });
  }
}
