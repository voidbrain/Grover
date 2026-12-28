import { TANK_TITLES, alertMargin, type Alert, type HubText, type Probe, type Reading } from '@grover/contracts';
import type { Bus } from './events.ts';
import type { Store } from './store.ts';

/**
 * Keeps the list of things that need the owner, and announces each change on the bus (the client shows them,
 * NERV picks them up over MCP and delivers them). An alert is raised once and stays until its condition clears.
 *
 * Sources: probe thresholds (`alertBelow` / `alertAbove`, e.g. a supply tank running low; clears only past the
 * probe kind's hysteresis margin so a reading at the threshold does not flap), feeds that were refused or aborted
 * (raised by the Feeder), agents that go offline, and outputs an agent's status says failed to switch off.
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
        const room = ev.agent.roomId;
        if (!room) return;
        const key = `agent:${ev.agent.agentId}`;
        if (ev.agent.online) this.clear(key);
        else
          this.raise({
            key,
            roomId: room,
            potId: null,
            level: 'bad',
            message: `Agent ${ev.agent.agentId} is offline: the tent runs on its own schedules, no feeds.`,
            text: { code: 'alert.agentOffline', params: { agent: ev.agent.agentId } },
          });
        // Only a running agent knows: one that is away says nothing about its outputs, so their alerts stay.
        if (ev.agent.online && ev.agent.status?.state === 'online') this.onStuck(room, ev.agent.status.stuck ?? []);
      }
    });
  }

  stop(): void {
    this.off();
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

  /** One alert per output of the room that failed to switch off, until the agent no longer lists it (B-047). */
  private onStuck(roomId: string, stuck: string[]): void {
    const names = new Map(
      this.store
        .listActuators(roomId)
        .filter((a) => stuck.includes(a.id))
        .map((a) => [`stuck:${a.id}`, a.name]),
    );
    for (const a of this.store.alerts())
      if (a.key.startsWith('stuck:') && a.roomId === roomId && !names.has(a.key)) this.clear(a.key);
    for (const [key, name] of names)
      this.raise({
        key,
        roomId,
        potId: null,
        level: 'bad',
        message: `${name} failed to switch off and may still be on. The agent tries again every second; check it in the tent.`,
        text: { code: 'alert.stuckOn', params: { actuator: name } },
      });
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
