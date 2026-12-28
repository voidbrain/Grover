import {
  TANK_TITLES,
  alertMargin,
  type AgentView,
  type Alert,
  type HubText,
  type HubTextCode,
  type Probe,
  type Reading,
} from '@grover/contracts';
import { CONFIRM_MS, type AgentLink } from './agents.ts';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

/** The text of an output deleted together with its agent, which only the owner can end (B-054). */
const LEFT_OVER = 'alert.stuckGone';

/**
 * Keeps the list of things that need the owner, and announces each change on the bus (the client shows them,
 * NERV picks them up over MCP and delivers them). An alert is raised once and stays until its condition clears.
 *
 * Sources: probe thresholds (`alertBelow` / `alertAbove`, e.g. a supply tank running low; clears only past the
 * probe kind's hysteresis margin so a reading at the threshold does not flap), feeds that were refused or aborted
 * (raised by the Feeder), agents that go offline, may still run a tent they lost, or have their key refused, and
 * outputs an agent's status says failed to switch off.
 */
export class Alerts {
  private readonly store: Store;
  private readonly bus: Bus;
  private readonly now: () => number;
  private readonly off: () => void;

  constructor(store: Store, bus: Bus, now: () => number = Date.now) {
    this.store = store;
    this.bus = bus;
    this.now = now;
    this.off = bus.on((ev) => {
      if (ev.type === 'reading') this.onReading(ev.reading);
      else if (ev.type === 'agent') {
        this.onAgent(ev.agent);
        // Only a running agent knows: one that is away says nothing about its outputs, so their alerts stay.
        if (ev.agent.online && ev.agent.status?.state === 'online') this.onStuck(ev.agent, ev.agent.status.stuck ?? []);
      }
    });
  }

  stop(): void {
    this.off();
  }

  /** What the alerts ask about an agent beyond its view (B-043). */
  private link: Pick<AgentLink, 'refusal' | 'isWaiting' | 'isHolding' | 'setAgentWatcher' | 'view'> | null = null;
  watch(link: NonNullable<typeof this.link>): void {
    this.findLeftOver();
    this.link = link;
    link.setAgentWatcher((agent) => this.onAgent(agent));
    // What was open before this start: a refusal is only known while it goes on, a lost tent is stored.
    const open = this.store.alerts().flatMap((a) => (a.key.startsWith('agent:') ? [a.key.slice(6)] : []));
    for (const id of new Set([...open, ...this.store.releasedTents().map((r) => r.agentId)]))
      this.onAgent(link.view(id));
  }

  /**
   * One alert per agent, the gravest first: it lost its tent and may still be running, the hub refuses its key, it is
   * offline.
   */
  private onAgent(agent: AgentView): void {
    const id = agent.agentId;
    const key = `agent:${id}`;
    const raise = (roomId: string, message: string, code: HubTextCode, params: HubText['params'] = {}) =>
      this.raise({ key, roomId, potId: null, level: 'bad', message, text: { code, params: { agent: id, ...params } } });
    const [lost] = this.store.releasedTents(id);
    const refusal = this.link?.refusal(id) ?? null;
    if (lost && (!agent.online || this.now() - lost.since >= CONFIRM_MS)) {
      const tent = lost.roomName;
      const mayRun = `Agent ${id} no longer has the tent ${tent}, but has not confirmed that everything is off: it may still be running.`;
      if (this.link?.isHolding(id))
        raise(lost.roomId, `${mayRun} The tent's new agent waits for it. Power it down.`, 'alert.agentHolds', { tent });
      else raise(lost.roomId, `${mayRun} Power it down.`, 'alert.agentMayRun', { tent });
    } else if (refusal === 'noAgents')
      raise(
        agent.roomId ?? 'none',
        `The hub knows no agents: it may have lost its list (a missing disk, an empty database). Agent ${id} asks to connect. Nothing was switched off: every agent runs on with its last settings. Bring the database back, or register the agents again.`,
        'alert.noAgents',
      );
    else if (refusal === 'unknown')
      raise(
        agent.roomId ?? 'none',
        `Agent ${id} asks to connect, but the hub does not know it: the hub may have lost it. It was not switched off and may still be running on its last settings. Register it again, or power it down.`,
        'alert.agentUnknown',
      );
    else if (refusal === 'refused')
      raise(
        agent.roomId ?? 'none',
        `Agent ${id} asks to connect with a key the hub does not accept. It may still be running; after 10 minutes it switches everything off. Give it a new key, or power it down.`,
        'alert.agentRefused',
      );
    else if (this.link?.isWaiting(id))
      raise(
        'none',
        `Agent ${id} runs a tent, but the hub has no tent for it: an old backup may have been restored. After 10 minutes it is told to switch everything off. Give it its tent, or power it down.`,
        'alert.agentNoTent',
      );
    else if (agent.roomId && !agent.online)
      raise(
        agent.roomId,
        `Agent ${id} is offline: the tent runs on its own schedules, no feeds.`,
        'alert.agentOffline',
      );
    else this.clear(key);
  }

  /**
   * The open alerts as NERV reads them (docs/DESIGN.md, "Alert contract"), newest first; a probe alert carries its
   * probe's kind in `context` (F-008-T06). The text code the client words (F-104-T06) is not part of the contract.
   */
  list(): Alert[] {
    return this.forClient().map((a) => {
      const contract = { ...a };
      delete contract.text;
      return contract;
    });
  }

  /** The open alerts as the client gets them: with each one's text code (F-104-T06). */
  forClient(): Alert[] {
    return this.store.alerts().map((a) => {
      const probeId = /^probe:(.+):(?:below|above)$/.exec(a.key)?.[1];
      if (probeId === undefined) return a;
      try {
        return { ...a, context: { probeKind: this.store.getProbe(probeId).kind } };
      } catch {
        return a; // Deleted meanwhile: no kind to give (NERV then counts it as serious).
      }
    });
  }

  raise(a: Omit<Alert, 'since'>): void {
    const alert = { ...a, since: this.now() };
    if (this.store.raiseAlert(alert)) this.bus.emit({ type: 'alert', alert, cleared: false });
  }

  clear(key: string): void {
    const alert = this.store.clearAlert(key);
    if (alert) this.bus.emit({ type: 'alert', alert, cleared: true });
  }

  /**
   * Marks the alerts of outputs that may still be on and were deleted together with the agent that reported them: no
   * status can tell any more, so only the owner who checked the output ends such an alert (B-054). The mark is stored:
   * a new agent or a new output under the old id knows nothing of the old one and must not end it by itself. Called
   * after each deletion and at the start.
   */
  findLeftOver(): void {
    const agents = this.store.listAgents();
    for (const a of this.store.alerts()) {
      if (!a.key.startsWith('stuck:') || a.text?.code === LEFT_OVER) continue;
      const id = a.key.slice(6);
      const reporter = a.text?.params['agent'];
      if (this.hasActuator(id) || agents.some((g) => g.id === reporter || g.status?.stuck?.includes(id))) continue;
      // An alert from before B-054 does not name its agent: any that had the output may still tell.
      if (reporter === undefined && agents.some((g) => this.had(g.id, id))) continue;
      const actuator = String(a.text?.params['actuator'] ?? id);
      this.raise({
        ...a,
        message: `${actuator} failed to switch off and may still be on. It and its agent are no longer in the setup, so the hub cannot tell when it is off: check it in the tent and switch it off there, then dismiss this.`,
        text: { code: LEFT_OVER, params: { actuator } },
      });
    }
  }

  private hasActuator(id: string): boolean {
    return this.store.listActuators().some((a) => a.id === id);
  }

  /** The agent has the output, or had it before. */
  private had(agentId: string, id: string): boolean {
    return (
      this.store.agentOwns(agentId, 'actuators', id) || this.store.ownershipEnded(agentId, 'actuators', id) !== null
    );
  }

  /** The owner checked a left-over output. False when there is no such alert, or a status can still clear it. */
  dismissStuck(actuatorId: string): boolean {
    const alert = this.store.alerts().find((a) => a.key === `stuck:${actuatorId}`);
    if (alert?.text?.code !== LEFT_OVER) return false;
    this.clear(alert.key);
    return true;
  }

  /**
   * One alert per output that failed to switch off, until the agent no longer lists it (B-047). Also one that was
   * removed from the setup or is in a tent the agent lost; another agent that has the output now cannot clear it, nor
   * can one that had a removed output before the agent that reported it (B-054).
   */
  private onStuck({ agentId, roomId }: AgentView, stuck: string[]): void {
    const others = this.store.listAgents().flatMap((a) => (a.id === agentId ? [] : (a.status?.stuck ?? [])));
    for (const { key, text } of this.store.alerts()) {
      const id = key.startsWith('stuck:') ? key.slice(6) : null;
      if (id === null || stuck.includes(id) || others.includes(id)) continue;
      if (text?.code === LEFT_OVER) continue; // Only the owner's own press ends it.
      const reporter = text?.params['agent'];
      if (reporter !== undefined && reporter !== agentId && !this.hasActuator(id)) continue;
      if (this.had(agentId, id)) this.clear(key);
    }
    for (const id of stuck) {
      let output = { name: id, roomId: roomId ?? 'none' };
      try {
        output = this.store.getActuator(id);
      } catch {
        // Removed from the setup: its id names it.
      }
      this.raise({
        key: `stuck:${id}`,
        roomId: output.roomId,
        potId: null,
        level: 'bad',
        message: `${output.name} failed to switch off and may still be on. The agent tries again every second; check it in the tent.`,
        text: { code: 'alert.stuckOn', params: { actuator: output.name, agent: agentId } },
      });
    }
  }

  private onReading(r: Reading): void {
    let probe: Probe;
    try {
      probe = this.store.getProbe(r.probeId);
    } catch {
      return;
    }
    // Volts from an uncalibrated analog pH/EC probe say nothing about the solution (F-004).
    if (this.store.needsCalibration(probe) || r.at < (probe.calibration?.calibratedAt ?? 0)) return;
    const below = `probe:${probe.id}:below`;
    const above = `probe:${probe.id}:above`;
    const active = new Set(this.store.alerts().map((a) => a.key));
    const margin = alertMargin(probe);
    if (probe.alertBelow === null) {
      this.clear(below);
    } else {
      const clearAt = probe.alertBelow + margin;
      const isBelow = r.value < probe.alertBelow - EPSILON;
      const held = !isBelow && active.has(below) && r.value < clearAt - EPSILON;
      if (isBelow || held) {
        this.raise({
          key: below,
          roomId: probe.roomId,
          potId: probe.potId,
          level: 'warn',
          ...belowMessage(probe, r.value, held, clearAt),
        });
      } else {
        this.clear(below);
      }
    }
    if (probe.alertAbove === null) {
      this.clear(above);
    } else {
      const clearAt = probe.alertAbove - margin;
      const isAbove = r.value > probe.alertAbove + EPSILON;
      const held = !isAbove && active.has(above) && r.value > clearAt + EPSILON;
      if (isAbove || held) {
        this.raise({
          key: above,
          roomId: probe.roomId,
          potId: probe.potId,
          level: 'warn',
          ...aboveMessage(probe, r.value, held, clearAt),
        });
      } else {
        this.clear(above);
      }
    }
  }
}

/** Floating-point tolerance for threshold and clear-point comparisons (e.g. 0.2 + 0.1 or 0.7 - 0.4). */
const EPSILON = 1e-9;

/** Strips IEEE-754 rounding noise (e.g. 0.30000000000000004 -> 0.3) from formatted values and bounds. */
const clean = (n: number): number => Number(n.toPrecision(12));

type Worded = { message: string; text: HubText };

function belowMessage(probe: Probe, value: number, held: boolean, clearAt: number): Worded {
  const v = clean(value);
  const threshold = clean(probe.alertBelow!);
  const clear = clean(clearAt);
  if (probe.tank && probe.tank !== 'mix') {
    const tank = probe.tank;
    if (held) {
      return {
        message: `${TANK_TITLES[tank]} tank at ${v} (threshold ${threshold}, alert held until at least ${clear}): refill it.`,
        text: { code: 'alert.tankHeld', params: { tank, value: v, threshold, clear } },
      };
    }
    return {
      message: `${TANK_TITLES[tank]} tank low (${v}, alert below ${threshold}): refill it. Feeds that need it are refused until then.`,
      text: { code: 'alert.tankLow', params: { tank, value: v, threshold } },
    };
  }
  if (held) {
    return {
      message: `${probe.name} at ${v} (threshold ${threshold}, alert held until at least ${clear}).`,
      text: { code: 'alert.probeBelowHeld', params: { probe: probe.name, value: v, threshold, clear } },
    };
  }
  return {
    message: `${probe.name} at ${v}, below ${threshold}.`,
    text: { code: 'alert.probeBelow', params: { probe: probe.name, value: v, threshold } },
  };
}

function aboveMessage(probe: Probe, value: number, held: boolean, clearAt: number): Worded {
  const v = clean(value);
  const threshold = clean(probe.alertAbove!);
  const clear = clean(clearAt);
  if (held) {
    return {
      message: `${probe.name} at ${v} (threshold ${threshold}, alert held until at most ${clear}).`,
      text: { code: 'alert.probeAboveHeld', params: { probe: probe.name, value: v, threshold, clear } },
    };
  }
  return {
    message: `${probe.name} at ${v}, above ${threshold}.`,
    text: { code: 'alert.probeAbove', params: { probe: probe.name, value: v, threshold } },
  };
}
