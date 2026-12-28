import {
  COMPENSATION_TEMP_MAX_AGE_MS,
  isPump,
  localTime,
  scheduleOnDay,
  TIMER_PROTOCOL,
  usableTemp,
  type ActuationSource,
  type CommandAck,
  type CommandResult,
  type HubText,
  type HubTextCode,
  type OperatingMode,
} from '@grover/contracts';
import type { AgentLink } from './agents.ts';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

/** A command the hub will not send, with its reason in English and as a code the client words (F-104-T06). */
export class Refused extends Error {
  readonly text?: HubText;
  constructor(message: string, text?: HubText) {
    super(message);
    this.text = text;
  }
}

const refused = (message: string, code: HubTextCode, params: HubText['params'] = {}): Refused =>
  new Refused(message, { code, params });

/** The answer to a switch or Stop all, with the actuators it failed to switch off, if any (B-047). */
const offResult = (ack: CommandAck): CommandResult => ({
  commandId: ack.id,
  ok: ack.ok,
  error: ack.error,
  value: ack.value,
  ...(!ack.ok && ack.stuck?.length ? { stuck: ack.stuck } : {}),
});

/** The longest timed switch (F-028, owner 2026-12-05: "24 h, longer with confirmation"). */
export const MAX_TIMER_MINUTES = 1440;

/**
 * Every single hardware action goes through here: the HTTP API and MCP tools (NERV). Feeds are planned by the Feeder
 * and run by the agent as one sequence with the same limits.
 * The hub refuses what the room's mode or the actuator's limits do not allow; the agent enforces the
 * same limits again on its side, so a bad hub cannot run a pump past its cap.
 */
export class Commands {
  private readonly store: Store;
  private readonly agents: AgentLink;
  private readonly bus: Bus;
  private readonly now: () => number;
  constructor(store: Store, agents: AgentLink, bus: Bus, now: () => number = Date.now) {
    this.store = store;
    this.agents = agents;
    this.bus = bus;
    this.now = now;
  }

  private agentFor(roomId: string): string {
    const room = this.store.getRoom(roomId);
    if (!room.agentId) throw refused(`room ${room.id} has no agent`, 'refuse.noAgent', { room: room.name });
    const old = this.agents.heldBy(roomId);
    if (old)
      throw refused(
        `agent ${old} had this tent and has not confirmed that everything is off: ${room.agentId} starts nothing until then`,
        'refuse.handover',
        { old, agent: room.agentId },
      );
    return room.agentId;
  }

  async readProbe(probeId: string): Promise<CommandResult> {
    const probe = this.store.getProbe(probeId);
    if (!probe.enabled) throw refused(`probe ${probeId} is disabled`, 'refuse.probeDisabled', { probe: probe.name });
    if (this.store.getRoom(probe.roomId).mode === 'off') throw refused('room is off', 'refuse.roomOff');
    const ack = await this.agents.command(this.agentFor(probe.roomId), { kind: 'read', probeId, raw: false });
    // Made with another calibration than the current one (the new one has not reached the agent yet): other units.
    if (ack.ok && ack.calibratedAt !== (probe.calibration?.calibratedAt ?? null))
      return {
        commandId: ack.id,
        ok: false,
        error: 'the agent does not have the current calibration yet: read again in a moment',
        value: null,
      };
    // Store it now (B-004): the agent's reading event for the same reading may come later, and is then ignored.
    if (
      ack.ok &&
      ack.value !== null &&
      this.store.acceptReading({ probeId, value: ack.value, at: ack.at }, ack.calibratedAt)
    )
      this.bus.emit({ type: 'reading', reading: { probeId, value: ack.value, at: ack.at } });
    return { commandId: ack.id, ok: ack.ok, error: ack.error, value: ack.value };
  }

  /**
   * The driver's value before calibration, for taking a calibration point (F-004), with the latest temperature of
   * the probe the calibration compensates with. Not stored as a reading.
   */
  async readRaw(probeId: string): Promise<{ raw: number; tempC: number | null }> {
    const probe = this.store.getProbe(probeId);
    if (!probe.enabled) throw refused(`probe ${probeId} is disabled`, 'refuse.probeDisabled', { probe: probe.name });
    if (this.store.getRoom(probe.roomId).mode === 'off') throw refused('room is off', 'refuse.roomOff');
    const ack = await this.agents.command(this.agentFor(probe.roomId), { kind: 'read', probeId, raw: true });
    if (!ack.ok || ack.value === null) throw new Refused(ack.error ?? 'the agent could not read the probe');
    const tempProbe = probe.calibration?.tempProbeId ?? this.store.roomWaterTemp(probe);
    const temp = tempProbe ? this.store.latestReading(tempProbe) : null;
    const recent = temp && Date.now() - temp.at <= COMPENSATION_TEMP_MAX_AGE_MS && usableTemp(temp.value);
    return { raw: ack.value, tempC: recent ? temp.value : null };
  }

  /** Bounded run of a pump. Give `ml` (needs a calibrated pump) or `durationMs`. */
  async run(
    actuatorId: string,
    req: { durationMs?: number; ml?: number },
    source: ActuationSource,
  ): Promise<CommandResult> {
    const a = this.store.getActuator(actuatorId);
    const room = this.store.getRoom(a.roomId);
    if (!a.enabled) throw refused(`actuator ${a.id} is disabled`, 'refuse.actuatorDisabled', { actuator: a.name });
    if (!isPump(a.kind))
      throw refused(`${a.id} is a ${a.kind}: switch it on or off instead`, 'refuse.notPump', { actuator: a.name });
    if (room.mode !== 'normal')
      throw refused(`room ${room.id} is ${room.mode}: pumps only run in normal mode`, 'refuse.notNormal', {
        room: room.name,
      });
    if (this.store.openFeeds(room.id).length)
      throw refused('a feed is running in this tent: wait for it, or Stop all', 'refuse.feedRunning');
    let durationMs = req.durationMs;
    if (req.ml !== undefined) {
      if (!a.mlPerSecond)
        throw refused(`${a.id} is not calibrated (mlPerSecond missing)`, 'refuse.notCalibrated', {
          actuator: a.name,
        });
      durationMs = Math.round((req.ml / a.mlPerSecond) * 1000);
    }
    if (!durationMs || durationMs <= 0) throw refused('nothing to run', 'refuse.nothingToRun');
    if (a.maxRunMs > 0 && durationMs > a.maxRunMs)
      throw refused(`${durationMs} ms exceeds the ${a.maxRunMs} ms cap of ${a.id}`, 'refuse.overCap', {
        ms: durationMs,
        cap: a.maxRunMs,
        actuator: a.name,
      });
    const ack = await this.agents.command(this.agentFor(a.roomId), { kind: 'run', actuatorId, durationMs, source });
    return { commandId: ack.id, ok: ack.ok, error: ack.error, value: ack.value };
  }

  /**
   * Switches an actuator on or off. With `durationMinutes` (F-028) the hub records a timer, before the command is
   * sent, and `Timers` switches it back when it is due. Any other switch of the same actuator cancels its open
   * timer; a new timed one replaces it. Source `timer` is that revert, and cancels nothing.
   */
  async switch(
    actuatorId: string,
    on: boolean,
    source: ActuationSource,
    durationMinutes?: number,
  ): Promise<CommandResult> {
    const a = this.store.getActuator(actuatorId);
    const room = this.store.getRoom(a.roomId);
    if (!a.enabled) throw refused(`actuator ${a.id} is disabled`, 'refuse.actuatorDisabled', { actuator: a.name });
    if (durationMinutes !== undefined) {
      if (isPump(a.kind))
        throw refused(`${a.id} is a pump: it takes a bounded run, not a timed switch`, 'refuse.timedPump', {
          actuator: a.name,
        });
      if (!Number.isInteger(durationMinutes) || durationMinutes < 1)
        throw refused('a timed switch lasts a whole number of minutes, at least 1', 'refuse.timerMinutes');
      if (durationMinutes > MAX_TIMER_MINUTES)
        throw refused(
          `a timed switch lasts at most 24 hours (${MAX_TIMER_MINUTES} minutes); a longer one needs the owner's confirmation`,
          'refuse.timerMax',
          { max: MAX_TIMER_MINUTES },
        );
      // An older agent would not get the timer (it refuses the newer config), so its schedules would undo it (F-032).
      const status = room.agentId ? this.store.listAgents().find((x) => x.id === room.agentId)?.status : null;
      if (status && status.protocol < TIMER_PROTOCOL)
        throw refused(
          `the agent on the Pi is too old for a timed switch (protocol ${status.protocol}, needs ${TIMER_PROTOCOL}): update it`,
          'refuse.agentTooOld',
          { protocol: status.protocol, needs: TIMER_PROTOCOL },
        );
      // Dark wins over a timer, never over a direct command (owner 2026-12-14, F-032): the agent would keep it off.
      if (on && room.agentId) {
        const config = this.agents.buildConfig(room.agentId);
        const { day, minuteOfDay } = localTime(new Date(this.now()), config?.timezone ?? 'UTC');
        const dark = config?.schedules.some(
          (s) =>
            s.enabled &&
            s.rule.kind === 'dark' &&
            s.target.type === 'actuator' &&
            s.target.actuatorId === actuatorId &&
            scheduleOnDay(s, day, minuteOfDay),
        );
        if (dark)
          throw refused(
            `${a.id} is in a dark period: a timer cannot switch it on; switch it on without a duration`,
            'refuse.darkPeriod',
            { actuator: a.name },
          );
      }
    }
    if (isPump(a.kind) && on)
      throw refused(`${a.id} is a pump: use a bounded run`, 'refuse.pumpOn', { actuator: a.name });
    if (on && room.mode === 'off') throw refused('room is off', 'refuse.roomOff');
    if (on && room.mode === 'silent' && a.kind !== 'light')
      throw refused('room is silent: only lights can switch on', 'refuse.roomSilent');
    let timerId: number | null = null;
    let timersChanged = false;
    if (source !== 'timer') {
      const replaced = this.store.openTimers({ actuatorId })[0];
      timersChanged = this.cancelTimers(
        { actuatorId },
        durationMinutes === undefined
          ? `cancelled: switched ${on ? 'on' : 'off'} (${source})`
          : 'replaced by a new timer',
      );
      if (durationMinutes !== undefined) {
        const now = this.now();
        timerId = this.store.addTimer({
          actuatorId,
          roomId: a.roomId,
          onDuring: on,
          // A replaced timer keeps what was there before the first one.
          beforeOn: replaced ? replaced.beforeOn : this.store.actuatorOn(actuatorId),
          dueAt: now + durationMinutes * 60_000,
          source,
          createdAt: now,
        }).id;
        timersChanged = true;
      }
    }
    // The agent hears about the timer (or its end) before the switch, and runs a command only after the config before
    // it is applied: the switch is the last word (F-032).
    if (timersChanged) this.publishRoomConfig(a.roomId);
    let ack;
    try {
      ack = await this.agents.command(this.agentFor(a.roomId), { kind: 'switch', actuatorId, on, source });
    } catch (err) {
      if (timerId !== null) this.closeTimer(timerId, a.roomId, `not switched: ${(err as Error).message}`);
      throw err;
    }
    const result = offResult(ack);
    // A timed switch-off that failed is still retried by the agent, so its timer must still bring it back (B-047).
    if (timerId !== null && !ack.ok && !result.stuck) this.closeTimer(timerId, a.roomId, `not switched: ${ack.error}`);
    return result;
  }

  /** Cancels any open timer on an actuator without changing its current state (F-028-T03). */
  cancelTimer(actuatorId: string, source: ActuationSource = 'manual'): boolean {
    this.store.getActuator(actuatorId);
    const open = this.store.openTimers({ actuatorId });
    if (!open.length) return false;
    this.cancelTimers({ actuatorId }, `cancelled (${source})`);
    this.publishRoomConfig(open[0]!.roomId);
    return true;
  }

  /** Closes a timer and drops it from the agent's config (F-032). */
  closeTimer(timerId: number, roomId: string, outcome: string): void {
    this.store.closeTimer(timerId, this.now(), outcome);
    this.publishRoomConfig(roomId);
  }

  /** Queued before any command sent after it (`AgentLink.send`), so the agent applies it first. */
  private publishRoomConfig(roomId: string): void {
    const agentId = this.store.getRoom(roomId).agentId;
    if (agentId) void this.agents.publishConfig(agentId);
  }

  /** True when a timer was open: the config must be republished. */
  private cancelTimers(filter: { roomId?: string; actuatorId?: string }, outcome: string): boolean {
    const open = this.store.openTimers(filter);
    for (const t of open) this.store.closeTimer(t.id, this.now(), outcome);
    return open.length > 0;
  }

  /**
   * Emergency stop: everything in the room off now, on its agent and on any other that could still drive it (B-043).
   * With more than one to reach, it says which it did not.
   */
  async stopAll(roomId: string, source: ActuationSource): Promise<CommandResult> {
    if (this.cancelTimers({ roomId }, 'cancelled: Stop all')) this.publishRoomConfig(roomId);
    const own = this.store.getRoom(roomId).agentId;
    const others = this.agents.mayStillDrive(roomId);
    const stop = (agentId: string) => this.agents.command(agentId, { kind: 'stop_all', source });
    if (!others.length) {
      return offResult(await stop(own ?? this.agentFor(roomId)));
    }
    const targets = own ? [own, ...others] : others;
    const acks = await Promise.all(targets.map((id) => stop(id).catch(() => null)));
    const missed = targets.filter((_, i) => !acks[i]?.ok && !acks[i]?.stuck?.length).join(', ');
    if (missed)
      throw refused(
        `Stop all did not reach ${missed}: it may still be running, power it down. Any other agent of this tent has stopped.`,
        'refuse.stopNotReached',
        { missed },
      );
    // Reached, but an output of one of them would not switch off: that answer counts.
    return offResult(acks.find((ack) => !ack!.ok) ?? acks[0]!);
  }

  /** Changes the mode and pushes it to the agent. The agent applies it even if it misses this moment (retained config). */
  setMode(roomId: string, mode: OperatingMode): void {
    const room = this.store.getRoom(roomId);
    if (mode !== room.mode) this.cancelTimers({ roomId }, `cancelled: mode changed to ${mode}`);
    this.store.putRoom({ ...room, mode });
    if (room.agentId) void this.agents.publishConfig(room.agentId);
    this.bus.emit({ type: 'room', roomId, mode });
  }
}
