import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { Aedes } from 'aedes';
import {
  AgentCommand,
  AgentConfig,
  AgentEvent,
  AgentStatus,
  CommandAck,
  PROTOCOL_VERSION,
  configHash,
  parseTopic,
  topics,
  type AgentView,
} from '@grover/contracts';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

type CommandBody = AgentCommand extends infer C ? (C extends AgentCommand ? Omit<C, 'id'> : never) : never;

export class AgentOffline extends Error {}
export class CommandTimeout extends Error {}

/**
 * The hub side of the MQTT protocol: an embedded broker, agent authentication and
 * topic authorisation, telemetry intake, retained configs and request/ack commands.
 */
export class AgentLink {
  private broker!: Aedes;
  private server!: Server;
  private readonly online = new Set<string>();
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
    this.broker = await Aedes.createBroker({
      authenticate: (client, username, password, done) => {
        const ok =
          !!username &&
          client.id === username &&
          !!password &&
          this.store.checkAgentToken(username, password.toString());
        if (!ok) {
          const err = Object.assign(new Error('bad credentials'), { returnCode: 4 });
          return done(err as never, false);
        }
        done(null, true);
      },
      authorizePublish: (client, packet, done) => {
        const t = parseTopic(packet.topic);
        const ok =
          !!client &&
          !!t &&
          t.agentId === client.id &&
          (t.kind === 'status' || t.kind === 'events' || t.kind === 'acks');
        done(ok ? null : new Error(`not allowed: ${packet.topic}`));
      },
      authorizeSubscribe: (client, sub, done) => {
        const t = parseTopic(sub.topic);
        const ok = !!client && !!t && t.agentId === client.id && (t.kind === 'config' || t.kind === 'commands');
        done(ok ? null : new Error(`not allowed: ${sub.topic}`), ok ? sub : null);
      },
    });
    this.broker.on('client', (client) => {
      this.online.add(client.id);
      this.store.touchAgent(client.id);
      void this.publishConfig(client.id);
      this.emitAgent(client.id);
    });
    this.broker.on('clientDisconnect', (client) => {
      this.online.delete(client.id);
      this.emitAgent(client.id);
    });
    this.broker.on('publish', (packet, client) => {
      if (!client) return;
      this.handle(client.id, packet.topic, packet.payload.toString());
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
      configCurrent: !!status && status.configHash === this.configHashes.get(agentId),
    };
  }

  views(): AgentView[] {
    return this.store.listAgents().map((a) => this.view(a.id));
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

  /** Publishes (retained) the current config. Call after anything an agent runs on changes. */
  publishConfig(agentId: string): Promise<void> {
    const config = this.buildConfig(agentId);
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
    for (const a of this.store.listAgents()) void this.publishConfig(a.id);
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
        if (this.store.addFault(agentId, about.at, about.subject, message))
          this.bus.emit({ type: 'fault', agentId, subject: about.subject, message, at: about.at });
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

  private emitAgent(agentId: string): void {
    this.bus.emit({ type: 'agent', agent: this.view(agentId) });
  }
}
