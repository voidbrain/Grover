import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import mqtt, { type MqttClient } from 'mqtt';
import {
  REFUSED_CODE,
  Actuator,
  AgentCommand,
  AgentConfig,
  applyCalibration,
  COMPENSATION_TEMP_MAX_AGE_MS,
  PROTOCOL_VERSION,
  configHash,
  firesAt,
  isPump,
  localTime,
  parseCachedConfig,
  topics,
  scheduleOnDay,
  windowActive,
  type AgentStatus,
  type CommandAck,
  type Probe,
} from '@grover/contracts';
import { Actuators } from './actuators.ts';
import { FeedRunner } from './feed.ts';
import type { AgentEnv } from './config.ts';
import type { ActuatorDriver, DriverFactory, ProbeDriver } from './drivers/types.ts';
import { Outbox } from './outbox.ts';
import { withTimeout } from './timeout.ts';

const READ_TIMEOUT_MS = 5000;
const OPEN_TIMEOUT_MS = 5000;
const CLOSE_TIMEOUT_MS = 2000;
/** How long the hub must keep refusing this agent's key before it switches everything off (owner, B-043). */
export const REFUSED_OFF_MS = 10 * 60_000;

/**
 * The agent runs one room's hardware. It keeps running on its last config when the hub is gone:
 * schedules, windows and safety limits all live here. Automatic dosing does not: it needs the hub's
 * model, so without the hub the agent only does what is scheduled.
 */
export class Agent {
  private client: MqttClient | null = null;
  private config: AgentConfig | null = null;
  private hash: string | null = null;
  private probes = new Map<string, { probe: Probe; driver: ProbeDriver }>();
  private readonly actuators: Actuators;
  private readonly feeds: FeedRunner;
  private readonly outbox: Outbox;
  /**
   * The last edge acted on per window schedule: 'on', 'off', or 'off <day>' on a day the schedule does not run, so
   * each such day starts with an edge and a switch turned on by hand holds until that day ends, not for days.
   */
  private readonly lastWindow = new Map<string, string>();
  private lastMinute = '';
  /** Actuators already reported as failing to switch off (B-047). */
  private toldStuck = new Set<string>();
  /**
   * Actuators whose timer the hub just closed (F-032): the revert, or the command that cancelled the timer, is the
   * hub's, so the next tick records their window edges without switching them.
   */
  private readonly quiet = new Set<string>();
  /**
   * Actuators the hub reverted, or Stop all switched off, since the last config: their timer holds no more, though the config still has it until
   * the hub closes it, and the agent's clock may be short of the due time (F-032).
   */
  private readonly released = new Set<string>();
  /**
   * Lights switched on by a direct command (manual or MCP) during dark, with the day: dark does not switch them off
   * that day until they are switched off (owner 2026-12-14, F-032: "a command (not a timer) can still light up").
   */
  private readonly darkOverride = new Map<string, string>();
  private ticker: NodeJS.Timeout | null = null;
  private flushing = false;
  private readonly env: AgentEnv;
  private readonly drivers: DriverFactory;
  private readonly now: () => number;
  /** A clock that never jumps, for the refusals: a Pi has no clock of its own and sets the time after it starts. */
  private readonly monotonic: () => number;
  /** When the hub last refused the key (`monotonic`), null since its last good answer. */
  private refusedAt: number | null = null;
  /** How long the hub has refused the key since its last good answer; time without its answer is left out. */
  private refusedMs = 0;
  /** Connections tried since the last refusal. */
  private attempts = 0;
  /** Bumped when the agent forgets its config: one that was still waiting to be applied is dropped. */
  private generation = 0;
  /** stop() has settled and closed the outbox. */
  private ended = false;
  /** Settings received and not applied yet: until then `hash` is not what the agent ends up with (B-041). */
  private waiting = 0;
  private applying: Promise<void> = Promise.resolve();
  /** The mode of the newest settings received, applied or not (B-056). */
  private askedMode: AgentConfig['mode'] = 'normal';
  /** The probes being closed and opened. Only a reading waits for it: nothing that switches an output does (B-056). */
  private probing: Promise<void> = Promise.resolve();
  /** Counts the changes of probes, so that one a newer change replaced is dropped. */
  private probeChange = 0;
  /** Ticks run one at a time (F-032): a tick on an old config must not resume after a newer one ran. */
  private ticks: Promise<void> = Promise.resolve();
  private ticking = 0;

  constructor(
    env: AgentEnv,
    drivers: DriverFactory,
    now: () => number = Date.now,
    monotonic: () => number = () => performance.now(),
  ) {
    this.monotonic = monotonic;
    this.env = env;
    this.drivers = drivers;
    this.now = now;
    mkdirSync(env.stateDir, { recursive: true });
    this.outbox = new Outbox(join(env.stateDir, 'outbox.sqlite'));
    this.actuators = new Actuators(
      (actuation) => this.publishEvent({ type: 'actuation', actuation }),
      now,
      (message) => this.fault('actuators', message),
    );
    this.feeds = new FeedRunner({
      actuators: this.actuators,
      read: (probeId) => this.read(probeId),
      report: (feedId, potId, state, message) =>
        this.publishEvent({ type: 'feed', at: this.now(), feedId, potId, state, message }),
    });
  }

  private get configPath(): string {
    return join(this.env.stateDir, 'config.json');
  }

  async start(): Promise<void> {
    await this.adoptStillOn();
    await this.loadCachedConfig();
    // A tick still running (a slow relay) is not queued behind: the next second tries again.
    this.ticker = setInterval(() => {
      if (!this.ticking) void this.tick();
    }, 1000);

    const will = this.statusPayload('offline');
    this.client = mqtt.connect(this.env.hubUrl, {
      clientId: this.env.agentId,
      username: this.env.agentId,
      password: this.env.token,
      clean: false,
      reconnectPeriod: 5000,
      // Without it the client gives up for good on the first refused key (B-043).
      reconnectOnConnackError: true,
      will: { topic: topics.status(this.env.agentId), payload: Buffer.from(will), qos: 1, retain: true },
    });
    this.client.on('connect', () => {
      this.refusedAt = null;
      this.refusedMs = 0;
      this.client!.subscribe([topics.config(this.env.agentId), topics.commands(this.env.agentId)], { qos: 1 });
      this.publishStatus();
      void this.flush();
    });
    this.client.on('message', (topic, payload) => void this.onMessage(topic, payload.toString()));
    this.client.on('reconnect', () => this.attempts++);
    this.client.on('error', (err) => {
      console.error(`mqtt: ${err.message}`);
      if ((err as { code?: unknown }).code === REFUSED_CODE) this.onRefused();
    });
  }

  private get stillOnPath(): string {
    return join(this.env.stateDir, 'still-on.json');
  }
  private remembered = '[]';

  /**
   * Keeps on disk the outputs that may still be on, so a restart goes on switching them off although the settings that
   * named them are gone (B-043): all of them before the settings go, then only those that would not switch off.
   */
  private rememberOn(outputs: Actuator[]): void {
    const text = JSON.stringify(outputs);
    if (text === this.remembered) return;
    try {
      // By way of a second file: a crash in the middle must not leave half a list.
      if (outputs.length) {
        writeFileSync(`${this.stillOnPath}.new`, text);
        renameSync(`${this.stillOnPath}.new`, this.stillOnPath);
      } else rmSync(this.stillOnPath, { force: true });
      this.remembered = text;
    } catch (err) {
      this.fault('actuators', `what may still be on could not be saved: ${(err as Error).message}`);
    }
  }

  private async adoptStillOn(): Promise<void> {
    let text: string;
    try {
      text = readFileSync(this.stillOnPath, 'utf8');
    } catch {
      return; // Nothing was left on.
    }
    this.remembered = text;
    let outputs: Actuator[];
    try {
      outputs = JSON.parse(text).map((a: unknown) => Actuator.parse(a));
    } catch (err) {
      return this.fault('actuators', `what may still be on could not be read: ${(err as Error).message}`);
    }
    await this.actuators.adopt(
      outputs.map((actuator) => {
        // Opened at each try until that works: one that cannot be reached is not known to be off.
        let driver: ActuatorDriver | null = null;
        const set = async (on: boolean) => (driver ??= await this.drivers.actuator(actuator)).set(on);
        return { actuator, driver: { set } };
      }),
    );
    this.rememberOn(this.actuators.stuck());
  }

  /** Runs the config cached by the last run, so the agent works before (and without) the hub. */
  private async loadCachedConfig(): Promise<void> {
    let text: string;
    try {
      text = readFileSync(this.configPath, 'utf8');
    } catch {
      return; // No cached config yet: wait for the hub.
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (err) {
      return this.fault('config', `cached config is not JSON: ${(err as Error).message}`);
    }
    const parsed = parseCachedConfig(data);
    if (!parsed.success) return this.fault('config', `cached config refused: ${parsed.error.message}`);
    await this.apply(parsed.data, false);
  }

  private stopping: Promise<void> | null = null;

  /** Stops once: a second call (a repeated SIGINT) waits for the first instead of closing everything again. */
  stop(): Promise<void> {
    this.stopping ??= this.doStop();
    return this.stopping;
  }

  private async doStop(): Promise<void> {
    if (this.ticker) clearInterval(this.ticker);
    this.feeds.cancel('the agent is stopping');
    const off = this.actuators.shutDown();
    // Let what is under way end before the drivers and the outbox close: a config being applied, a tick, a switch-on
    // (it goes off again), a cancelled feed's report. Bounded: an output that never answers must not block a shutdown.
    const ended = (async () => {
      await off;
      await this.applying.catch(() => {});
      await this.ticks;
      await Promise.all([this.actuators.settled(), this.feeds.idle()]);
    })();
    const atMost = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
    await atMost(ended, 2000);
    await atMost(this.actuators.allOff('safety'), 1000);
    // Before the hub is told: a connection that no longer answers must not keep the drivers from closing.
    await atMost(
      this.drivers.close().catch((err) => console.error(err)),
      500,
    );
    if (this.client?.connected) {
      const told = new Promise<void>((r) =>
        this.client!.publish(
          topics.status(this.env.agentId),
          this.statusPayload('offline'),
          { qos: 1, retain: true },
          () => r(),
        ),
      );
      await atMost(told, 500);
    }
    // Force: with the hub unreachable a graceful end would wait for a connection that never comes.
    await this.client?.endAsync(true);
    this.ended = true;
    this.outbox.close();
  }

  get state(): {
    config: AgentConfig | null;
    active: string[];
    queued: number;
    connected: boolean;
    feed: string | null;
  } {
    return {
      feed: this.feeds.busy,
      config: this.config,
      active: this.actuators.active(),
      queued: this.outbox.size(),
      connected: !!this.client?.connected,
    };
  }

  // ── config ───────────────────────────────────────────────────────────────
  private apply(config: AgentConfig, persist = true): Promise<void> {
    const generation = this.generation;
    this.askedMode = config.mode;
    if (config.mode !== 'normal') {
      // At once: settings still being applied, or an output that does not answer, must not keep the others on (B-056).
      this.feeds.cancel(`the tent was set to ${config.mode}`);
      void this.enforceMode();
    }
    this.waiting++;
    this.applying = this.applying
      .then(() => (generation === this.generation ? this.doApply(config, persist) : undefined))
      .finally(() => void this.waiting--);
    return this.applying;
  }

  /**
   * The hub itself refused the key: this agent was deleted, or its key replaced (B-043). Only that answer counts; a
   * hub that is away, fails, lost its list or is hidden behind something else leaves the agent running on its own.
   * The time between two refusals counts only when no other attempt came between them.
   */
  private onRefused(): void {
    const now = this.monotonic();
    if (this.refusedAt !== null && this.attempts === 1) this.refusedMs += now - this.refusedAt;
    this.refusedAt = now;
    this.attempts = 0;
    if (!this.config || this.refusedMs < REFUSED_OFF_MS) return;
    this.fault('agent', 'the hub has refused this agent’s key for 10 minutes: everything off, settings forgotten');
    void this.forget(null);
  }

  /**
   * The agent has no tent any more (B-043): everything off now, no schedule, no saved config for a restart to bring
   * back. The outputs stay known, so one that fails to switch off stays reported on and the watchdog retries it.
   * `hash`: that of the hub's message, which the status then carries as the confirmation.
   */
  private forget(hash: string | null): Promise<void> {
    this.generation++;
    this.config = null;
    this.hash = null;
    this.feeds.cancel('this agent has no tent any more');
    // Before the files: a full disk must not delay it.
    const off = this.actuators.allOff('safety');
    this.rememberOn(this.actuators.known());
    try {
      rmSync(this.configPath, { force: true });
    } catch (err) {
      this.fault('config', `the saved config could not be deleted: ${(err as Error).message}`);
    }
    this.applying = this.applying
      .catch(() => {})
      .then(async () => {
        await off;
        // A config being applied or a tick still running could have switched something on meanwhile.
        await this.ticks;
        // Nor is "off" true while an output is still switching on: one that never answers is never confirmed.
        await this.actuators.offForGood();
        this.rememberOn(this.actuators.stuck());
        this.useProbes([]);
        this.darkOverride.clear();
        this.hash = hash;
        this.publishStatus();
      });
    return this.applying;
  }

  /** One that never opens must not keep the other settings from being applied (B-050). */
  private open<T>(driver: Promise<T>): Promise<T> {
    return withTimeout(driver, OPEN_TIMEOUT_MS, 'did not answer while it was opened');
  }

  /**
   * Closes the probes in use and opens these, after any change of probes still under way. Every wait has a limit, and a
   * change that a newer one replaced opens nothing.
   */
  private useProbes(probes: Probe[]): void {
    const change = ++this.probeChange;
    this.probing = this.probing
      .then(async () => {
        const old = [...this.probes.values()];
        this.probes.clear();
        await Promise.all(
          old.map(({ probe, driver }) =>
            this.tryProbe(probe, async () => {
              const closed = driver.close?.();
              if (closed) await withTimeout(closed, CLOSE_TIMEOUT_MS, 'did not answer while its port was closed');
            }),
          ),
        );
        for (const probe of probes) {
          if (this.stopping || change !== this.probeChange) return;
          await this.tryProbe(probe, async () => {
            this.probes.set(probe.id, { probe, driver: await this.open(this.drivers.probe(probe)) });
          });
        }
      })
      // Whatever went wrong, the next change starts clean.
      .catch((err) => console.error('probes:', err));
  }

  /** A probe that fails is a fault that names it, and stops no other: not even when the fault cannot be saved. */
  private async tryProbe(probe: Probe, step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (err) {
      try {
        this.fault(`probe ${probe.id}`, (err as Error).message);
      } catch (unsaved) {
        console.error(`probe ${probe.id}: the fault was not saved: ${(unsaved as Error).message}`);
      }
    }
  }

  private async doApply(config: AgentConfig, persist: boolean): Promise<void> {
    const hash = configHash(config);
    const previous = this.hash !== null ? this.config : null;
    const modeOnly = previous !== null && sameHardware(previous, config);
    // A feed survives a settings change that leaves its hardware alone, but not a mode change away from normal (`apply`).
    if (!modeOnly) this.feeds.cancel('the hardware settings changed');
    this.config = config;
    // New hardware settings are confirmed only once the old outputs are dealt with (below, B-043).
    if (modeOnly) this.hash = hash;
    else if (persist) this.rememberOn(this.actuators.known());
    if (persist) writeFileSync(this.configPath, JSON.stringify(config));

    if (!modeOnly) {
      this.useProbes(config.probes.filter((p) => p.enabled));
      // All at once, so that several that never open cost one time limit: Stop all is answered after it (B-056).
      const entries = await Promise.all(
        config.actuators.map(async (actuator) => {
          try {
            return [{ actuator, driver: await this.open(this.drivers.actuator(actuator)) }];
          } catch (err) {
            this.fault(`actuator ${actuator.id}`, (err as Error).message);
            return [];
          }
        }),
      );
      await this.actuators.load(entries.flat());
      this.rememberOn(this.actuators.stuck());
      if (this.config === config) this.hash = hash; // not when "no tent" came meanwhile
    }
    await this.enforceMode();
    if (previous && modeOnly && previous.mode === config.mode && previous.timezone === config.timezone) {
      // Only what changed catches up (F-032): a timer opening or closing changes the config, and must not re-apply
      // every window in the room over the switches made by hand since their last edge.
      const before = new Map(previous.schedules.map((s) => [s.id, JSON.stringify(s)]));
      const after = new Map(config.schedules.map((s) => [s.id, JSON.stringify(s)]));
      for (const id of [...before.keys(), ...after.keys()])
        if (before.get(id) !== after.get(id)) this.lastWindow.delete(id);
      const timed = new Set(config.timers.map((t) => t.actuatorId));
      for (const t of previous.timers) if (!timed.has(t.actuatorId)) this.quiet.add(t.actuatorId);
    } else {
      this.lastWindow.clear();
      this.lastMinute = '';
    }
    this.released.clear();
    this.publishStatus();
    await this.tick();
    this.quiet.clear();
  }

  /** The mode in force: a stricter one counts from the moment it is received, a looser one once it is applied. */
  private get mode(): AgentConfig['mode'] {
    const modes = [this.config?.mode ?? 'off', this.askedMode];
    return modes.includes('off') ? 'off' : modes.includes('silent') ? 'silent' : 'normal';
  }

  private async enforceMode(): Promise<void> {
    const mode = this.mode;
    if (mode === 'off') await this.actuators.allOff('safety');
    else if (mode === 'silent') await this.actuators.allOff('safety', (a) => a.kind === 'light');
  }

  // ── schedule ─────────────────────────────────────────────────────────────
  tick(): Promise<void> {
    this.ticking++;
    const run = this.ticks.then(() => this.runTick()).finally(() => this.ticking--);
    this.ticks = run.catch(() => {});
    return run;
  }

  /** Every output that failed to switch off and may still be on, those of earlier settings included. */
  private stuckIds(): string[] {
    return [...new Set(this.actuators.stuck().map((a) => a.id))];
  }

  private async runTick(): Promise<void> {
    const before = new Set(this.stuckIds());
    const acted = await this.actuators.watchdog();
    for (const id of acted)
      this.fault(
        `actuator ${id}`,
        before.has(id)
          ? 'had failed to switch off: switched off by the watchdog'
          : 'ran past its cap: forced off by the watchdog',
      );
    // One fault when an output will not switch off, not one per retry (B-047); the status carries it to the hub.
    const stuck = this.stuckIds();
    const told = this.toldStuck;
    this.toldStuck = new Set(stuck);
    const fresh = stuck.filter((id) => !told.has(id));
    for (const id of fresh)
      this.fault(`actuator ${id}`, 'failed to switch off: it may still be on, trying again every second');
    if (acted.length || fresh.length) this.rememberOn(this.actuators.stuck());
    if (fresh.length || told.size !== stuck.length) this.publishStatus();
    const config = this.config;
    // Once stop() began nothing is switched on again (the watchdog above still runs).
    if (!config || this.mode === 'off' || this.stopping) return;
    const { day, minuteOfDay } = localTime(new Date(this.now()), config.timezone);
    const minuteKey = `${day} ${minuteOfDay}`;
    // An open timer holds its actuator in its timed state (F-032), also after a restart; none of its schedules acts
    // until the timer is due, except a dark rule. Its edges are forgotten meanwhile, so past the due time, with the
    // hub away to revert it, the actuator catches up to them.
    const now = this.now();
    const timed = new Map(
      config.timers.filter((t) => t.until > now && !this.released.has(t.actuatorId)).map((t) => [t.actuatorId, t.on]),
    );
    const dark = new Set(
      config.schedules
        .filter((s) => s.enabled && s.rule.kind === 'dark' && s.target.type === 'actuator')
        .filter((s) => scheduleOnDay(s, day, minuteOfDay))
        .map((s) => (s.target.type === 'actuator' ? s.target.actuatorId : '')),
    );
    // Read anew before each switch: "off" may come while this tick waits for an output (B-056).
    const allows = (a: Actuator) => this.mode === 'normal' || (this.mode === 'silent' && a.kind === 'light');
    const newMinute = minuteKey !== this.lastMinute;
    this.lastMinute = minuteKey;

    // Switches some window schedule wants on now: another schedule's "off" edge must not cut that window short
    // (one light with a weekday and a weekend window, F-016).
    const wantedOn = new Set<string>();
    for (const s of config.schedules) {
      if (!s.enabled || s.target.type !== 'actuator' || s.rule.kind !== 'window') continue;
      const a = this.actuators.get(s.target.actuatorId);
      if (!a || !a.enabled || !allows(a)) continue;
      if (scheduleOnDay(s, day, minuteOfDay) && windowActive(s.rule, minuteOfDay)) wantedOn.add(a.id);
    }

    for (const s of config.schedules) {
      if (!s.enabled) continue;
      // Not one of its days (F-016): a window holds off, dark is not held, nothing fires.
      const onDay = scheduleOnDay(s, day, minuteOfDay);
      if (s.target.type === 'probe') {
        if (newMinute && onDay && firesAt(s.rule, minuteOfDay)) void this.read(s.target.probeId).catch(() => {});
        continue;
      }
      const actuator = this.actuators.get(s.target.actuatorId);
      if (!actuator || !actuator.enabled) continue;
      if (timed.has(actuator.id) && s.rule.kind !== 'dark') {
        this.lastWindow.delete(s.id);
        continue;
      }
      const allowed = allows(actuator);
      if (s.rule.kind === 'window' || s.rule.kind === 'dark') {
        const want = allowed && onDay && s.rule.kind === 'window' && windowActive(s.rule, minuteOfDay);
        // Dark is held, not just switched at an edge: a light switched on by hand goes off again on the next tick.
        if (this.darkOverride.get(actuator.id) !== day || !this.actuators.isOn(actuator.id))
          this.darkOverride.delete(actuator.id);
        if (
          s.rule.kind === 'dark' &&
          onDay &&
          this.actuators.isOn(actuator.id) &&
          !this.darkOverride.has(actuator.id)
        ) {
          await this.actuators
            .switch(actuator.id, false, 'schedule')
            .catch((err) => this.fault(`actuator ${actuator.id}`, err.message));
          continue;
        }
        // Dark on a day it does not run: nothing to hold, nothing to switch.
        if (s.rule.kind === 'dark' && !onDay) continue;
        // Act on edges only, so a manual switch holds until the next window boundary (or the end of a day the
        // window does not run).
        const edge = want ? 'on' : onDay ? 'off' : `off ${day}`;
        if (this.lastWindow.get(s.id) !== edge) {
          this.lastWindow.set(s.id, edge);
          if (this.quiet.has(actuator.id)) continue;
          // A stuck switch only may be on: a window that wants it on switches it on for real.
          if (
            (this.actuators.isOn(actuator.id) !== want || (want && this.actuators.isStuck(actuator.id))) &&
            (want || !wantedOn.has(actuator.id))
          )
            await this.actuators.switch(actuator.id, want, 'schedule').catch((err) => {
              // Forget the edge so the next tick tries again (a relay that was busy, a stop in between).
              this.lastWindow.delete(s.id);
              this.fault(`actuator ${actuator.id}`, err.message);
            });
        }
      } else if (
        newMinute &&
        allowed &&
        onDay &&
        firesAt(s.rule, minuteOfDay) &&
        !(isPump(actuator.kind) && this.feeds.busy)
      ) {
        if (isPump(actuator.kind)) {
          try {
            this.actuators.run(actuator.id, s.rule.durationMs, 'schedule');
          } catch (err) {
            this.fault(`actuator ${actuator.id}`, (err as Error).message);
          }
        } else if (s.rule.durationMs > 0) {
          await this.actuators.switch(actuator.id, true, 'schedule', null, s.rule.durationMs).catch(() => {});
        }
      }
    }

    for (const [id, on] of timed) {
      const actuator = this.actuators.get(id);
      if (!actuator || !actuator.enabled || this.actuators.isOn(id) === on) continue;
      if (on && (dark.has(id) || !allows(actuator))) continue;
      await this.actuators.switch(id, on, 'timer').catch((err) => this.fault(`actuator ${id}`, err.message));
    }
  }

  // ── probes ───────────────────────────────────────────────────────────────
  async read(probeId: string): Promise<number> {
    return (await this.takeReading(probeId)).value;
  }

  /** Last calibrated value per probe: the temperature a calibration compensates with. */
  private readonly lastValues = new Map<string, { value: number; at: number }>();

  /**
   * A reading, its time and the calibration it applied; the command ack for a read carries the same time, so the hub
   * stores it once, and the same `calibratedAt`, so the hub keeps only readings made with its current calibration.
   */
  private async takeReading(
    probeId: string,
    raw = false,
  ): Promise<{ value: number; at: number; calibratedAt: number | null }> {
    // Also for a change that comes while this waits.
    for (let change = -1; change !== this.probeChange;) {
      change = this.probeChange;
      await this.probing;
    }
    const entry = this.probes.get(probeId);
    if (!entry) throw new Error(`unknown or disabled probe ${probeId}`);
    try {
      const reading = await withTimeout(entry.driver.read(), READ_TIMEOUT_MS, `probe ${probeId} timed out`);
      if (!Number.isFinite(reading)) throw new Error(`probe ${probeId} returned ${reading}`);
      const at = this.now();
      // A raw read is for taking calibration points: the driver's value, not stored as a measurement.
      if (raw) return { value: reading, at, calibratedAt: null };
      const cal = entry.probe.calibration;
      const temp = cal?.tempProbeId ? this.lastValues.get(cal.tempProbeId) : undefined;
      // A stale temperature is not compensated with (applyCalibration also ignores one outside 0–50 °C).
      const tempC = temp && at - temp.at <= COMPENSATION_TEMP_MAX_AGE_MS ? temp.value : null;
      const value = cal ? applyCalibration(reading, cal, tempC) : reading;
      this.lastValues.set(probeId, { value, at });
      const calibratedAt = cal?.calibratedAt ?? null;
      this.publishEvent({ type: 'reading', reading: { probeId, value, at }, calibratedAt });
      return { value, at, calibratedAt };
    } catch (err) {
      this.fault(`probe ${probeId}`, (err as Error).message);
      throw err;
    }
  }

  // ── commands ─────────────────────────────────────────────────────────────
  private async onMessage(topic: string, payload: string): Promise<void> {
    let data: unknown;
    try {
      data = JSON.parse(payload);
    } catch {
      return;
    }
    if (topic === topics.config(this.env.agentId)) {
      if (this.stopping) return; // Switched off for good: a config now could switch a window on again.
      const parsed = AgentConfig.safeParse(data);
      if (!parsed.success) return this.fault('config', parsed.error.message);
      if (parsed.data.agentId !== this.env.agentId) return this.fault('config', `config is for ${parsed.data.agentId}`);
      const hash = configHash(parsed.data);
      if (hash === this.hash && !this.waiting) {
        // Asked again: the hub may be waiting for this answer before another agent starts (B-043).
        if (parsed.data.noTent) this.publishStatus();
        return;
      }
      await (parsed.data.noTent ? this.forget(hash) : this.apply(parsed.data));
    } else if (topic === topics.commands(this.env.agentId)) {
      const parsed = AgentCommand.safeParse(data);
      if (!parsed.success) return;
      this.ack(await this.execute(parsed.data));
    }
  }

  async execute(cmd: AgentCommand): Promise<CommandAck> {
    // A config delivered before this command is applied first (F-032): the hub publishes a closed timer before the
    // command that closed it, and the window catch-up of that config must not undo the command. Stop all does not
    // wait: it acts at once, and again once that config is applied.
    if (cmd.kind !== 'stop_all') await this.applying.catch(() => {});
    // Once stop() began only Stop all is honoured: anything else could switch an actuator on after the switch-off.
    if (this.stopping && cmd.kind !== 'stop_all')
      return { id: cmd.id, ok: false, error: 'agent is stopping', value: null, at: this.now(), calibratedAt: null };
    const ack = (
      ok: boolean,
      error: string | null,
      value: number | null = null,
      at = this.now(),
      calibratedAt: number | null = null,
    ): CommandAck => ({ id: cmd.id, ok, error, value, at, calibratedAt });
    const leftOn = (stuck: string[]): CommandAck => ({
      ...ack(false, `${stuck.join(', ')} failed to switch off and may still be on: the agent keeps trying`),
      stuck,
    });
    try {
      const mode = this.mode;
      switch (cmd.kind) {
        case 'read':
          if (mode === 'off') return ack(false, 'agent is off');
          {
            const r = await this.takeReading(cmd.probeId, cmd.raw);
            return ack(true, null, r.value, r.at, r.calibratedAt);
          }
        case 'run': {
          if (mode !== 'normal') return ack(false, `agent is ${mode}`);
          if (this.feeds.busy) return ack(false, 'a feed is running: wait for it, or Stop all');
          const { durationMs } = this.actuators.run(cmd.actuatorId, cmd.durationMs, cmd.source, cmd.id);
          return ack(true, null, durationMs);
        }
        case 'switch': {
          const a = this.actuators.get(cmd.actuatorId);
          if (cmd.on && (mode === 'off' || (mode === 'silent' && a?.kind !== 'light')))
            return ack(false, `agent is ${mode}`);
          await this.actuators.switch(cmd.actuatorId, cmd.on, cmd.source, cmd.id);
          if (cmd.source === 'timer') this.released.add(cmd.actuatorId);
          if (!cmd.on) this.darkOverride.delete(cmd.actuatorId);
          if (cmd.on && (cmd.source === 'manual' || cmd.source === 'mcp') && this.config)
            this.darkOverride.set(cmd.actuatorId, localTime(new Date(this.now()), this.config.timezone).day);
          if (!cmd.on && this.actuators.isStuck(cmd.actuatorId)) return leftOn([cmd.actuatorId]);
          return ack(true, null, cmd.on ? 1 : 0);
        }
        case 'stop_all': {
          this.feeds.cancel('Stop all was used');
          // No timer holds anything on after Stop all, whatever config comes after it, and dark holds again.
          this.darkOverride.clear();
          for (const t of this.config?.timers ?? []) this.released.add(t.actuatorId);
          await this.actuators.allOff(cmd.source);
          await this.applying.catch(() => {});
          await this.actuators.offForGood(cmd.source);
          const stuck = this.stuckIds();
          return stuck.length ? leftOn(stuck) : ack(true, null);
        }
        case 'feed': {
          if (mode !== 'normal') return ack(false, `agent is ${mode}`);
          void this.feeds.start(cmd.plan);
          return ack(true, null);
        }
      }
    } catch (err) {
      return ack(false, (err as Error).message);
    }
  }

  // ── outbound ─────────────────────────────────────────────────────────────
  private ack(a: CommandAck): void {
    this.client?.publish(topics.acks(this.env.agentId), JSON.stringify(a), { qos: 1 });
  }

  private fault(subject: string, message: string): void {
    console.error(`fault ${subject}: ${message}`);
    this.publishEvent({ type: 'fault', at: this.now(), subject, message });
  }

  private publishEvent(body: Parameters<Outbox['push']>[0]): void {
    if (this.ended) return; // a call that ran out of time after stop(): the log has its fault
    this.outbox.push(body);
    if (body.type === 'actuation' || (body.type === 'feed' && body.state !== 'step')) this.publishStatus();
    void this.flush();
  }

  /** Sends queued events in order; each leaves the outbox only once the broker has it. */
  private async flush(): Promise<void> {
    if (this.flushing || !this.client?.connected) return;
    this.flushing = true;
    try {
      for (;;) {
        const batch = this.outbox.peek();
        if (batch.length === 0) break;
        for (const ev of batch) {
          if (!this.client?.connected) return;
          await this.client.publishAsync(topics.events(this.env.agentId), JSON.stringify(ev), { qos: 1 });
          this.outbox.ack(ev.seq);
        }
      }
      // Everything sent: say so, so the hub knows no feed report is still on its way.
      this.publishStatus();
    } catch {
      // Disconnected mid-flush: the rest stays queued for the next connect.
    } finally {
      this.flushing = false;
    }
  }

  private statusPayload(state: 'online' | 'offline'): string {
    const s: AgentStatus = {
      state,
      protocol: PROTOCOL_VERSION,
      version: this.env.version,
      configHash: this.hash,
      mode: this.config?.mode ?? null,
      active: state === 'online' ? this.actuators.active() : [],
      stuck: state === 'online' ? this.stuckIds() : [],
      feed: state === 'online' ? this.feeds.busy : null,
      queued: this.outbox.size(),
      at: this.now(),
    };
    return JSON.stringify(s);
  }

  private publishStatus(): void {
    if (this.client?.connected)
      this.client.publish(topics.status(this.env.agentId), this.statusPayload('online'), { qos: 1, retain: true });
  }
}

/** True when only the mode (or schedules) changed, so drivers need not be rebuilt. */
function sameHardware(a: AgentConfig, b: AgentConfig): boolean {
  return JSON.stringify([a.probes, a.actuators]) === JSON.stringify([b.probes, b.actuators]);
}
