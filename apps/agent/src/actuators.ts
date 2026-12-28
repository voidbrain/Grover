import { actuatorPins, isPump, type Actuation, type ActuationSource, type Actuator } from '@grover/contracts';
import type { ActuatorDriver } from './drivers/types.ts';
import { withTimeout } from './timeout.ts';

interface Slot {
  actuator: Actuator;
  driver: ActuatorDriver;
  on: boolean;
  since: number | null;
  timer: NodeJS.Timeout | null;
  /** Settles the queued run when the pump goes off for any reason (timer, stop, watchdog, failure). */
  release: ((ran: boolean) => void) | null;
  /** The last switch-off failed: the relay may still be on, so it stays "on" and the watchdog retries. */
  stuck: boolean;
  /** Reported on only because a failed switch-on may have reached the relay (B-007): it may never have run. */
  unconfirmed: boolean;
  /** A run of this pump is queued or running: another is refused until it ends (B-005). */
  busy: 'waiting' | 'running' | null;
  /** Counts the waiting runs a switch-off dropped (B-049): a run starts only while the count is still its own. */
  dropped: number;
  /** Settles once every command given to this output so far has been carried out (B-049). */
  turn: Promise<unknown>;
  /** How many driver calls have not answered yet, also past their time limit (B-050). */
  pending: { on: number; off: number };
  source: ActuationSource;
  commandId: string | null;
}

/** How long a driver gets to switch an output before that counts as failed (B-050). */
const WRITE_TIMEOUT_MS = 2000;
/** How long new settings wait for a switch-on under way before it counts as one that may be on. */
const SWITCH_ON_WAIT_MS = 2000;

interface Entry {
  actuator: Actuator;
  driver: ActuatorDriver;
}

const newSlot = (actuator: Actuator, driver: ActuatorDriver): Slot => ({
  actuator,
  driver,
  on: false,
  since: null,
  timer: null,
  release: null,
  stuck: false,
  unconfirmed: false,
  busy: null,
  dropped: 0,
  turn: Promise.resolve(),
  pending: { on: 0, off: 0 },
  source: 'safety',
  commandId: null,
});

/** The pins an actuator drives; a simulated one has none and stands for itself. */
function outputs(a: Actuator): string[] {
  const pins = actuatorPins(a.binding);
  return pins.length ? pins : [`mock ${a.id}`];
}

/**
 * Owns every actuator on the agent and the safety rules that hold whatever the hub says:
 * - a pump never runs longer than its maxRunMs (timer, plus a watchdog that checks on every tick); a pump
 *   without a cap does not run at all;
 * - only one pump runs at a time (shared supply, and doses must not mix mid-measurement);
 * - pumps only run in bounded runs, never "on" indefinitely;
 * - a stop (Stop all, mode change, config change, shutdown) switches everything off AND drops every run still
 *   waiting, including one whose relay is still switching on: nothing starts after a stop;
 * - commands for one output are carried out in order, so the last one wins: a switch-off that arrives while the
 *   output is still switching on waits for that and then switches it off (a stop never waits);
 * - a relay that fails to switch off stays reported on until a retry succeeds; so does one whose switch-on failed
 *   and whose switch-off right after failed too (the failed write may have reached it). New settings do not end
 *   that, also when the actuator is renamed, rewired or removed (B-048).
 */
export class Actuators {
  private readonly slots = new Map<string, Slot>();
  /** Stuck slots of earlier settings: reported on and retried until off, never switched on again. */
  private readonly leftovers = new Set<Slot>();
  private pumpQueue: Promise<unknown> = Promise.resolve();
  /** Bumped by every stop; a run queued or switching on under an older epoch never (stays) on. */
  private epoch = 0;
  private readonly switchingOn = new Map<Promise<boolean>, Slot>();
  private closed = false;
  private readonly emit: (a: Actuation) => void;
  private readonly now: () => number;
  private readonly fault: (message: string) => void;

  /**
   * `fault` reports a failure that must not stop a switch-off (a throwing `emit`: the outbox insert, B-035), and a
   * queued pump run whose pump did not switch on (B-051).
   */
  constructor(emit: (a: Actuation) => void, now: () => number = Date.now, fault: (message: string) => void = () => {}) {
    this.emit = emit;
    this.now = now;
    this.fault = fault;
  }

  /** Replaces every output. One that would not switch off is kept as a leftover (B-048). */
  async load(entries: Entry[]): Promise<void> {
    await this.offForGood();
    for (const s of this.slots.values())
      if (s.on) {
        s.stuck = true;
        this.leftovers.add(s);
      } else await s.driver.close?.().catch(() => {});
    this.slots.clear();
    for (const { actuator, driver } of entries) this.slots.set(actuator.id, newSlot(actuator, driver));
    // All at once: one that hangs must not keep the ones after it waiting for their "off" (B-056).
    await Promise.all(
      [...this.slots.values()].map((slot) =>
        this.write(slot, false).catch(() => {
          // Not known to be off. Where a leftover holds its output, the leftover already says so.
          if (![...this.leftovers].some((l) => this.sharers(l).includes(slot))) this.mayBeOn(slot);
        }),
      ),
    );
  }

  /** Outputs of settings that are gone and that may still be on: switched off now, or by the watchdog. */
  async adopt(entries: Entry[]): Promise<void> {
    for (const { actuator, driver } of entries) {
      const slot = newSlot(actuator, driver);
      this.leftovers.add(slot);
      this.mayBeOn(slot);
    }
    await this.allOff('safety');
  }

  /** Every output known here, those of earlier settings that would not switch off included. */
  known(): Actuator[] {
    return this.all().map((s) => s.actuator);
  }

  /** The outputs that would not switch off. */
  stuck(): Actuator[] {
    return this.all()
      .filter((s) => s.stuck)
      .map((s) => s.actuator);
  }

  private all(): Slot[] {
    return [...this.leftovers, ...this.slots.values()];
  }

  /** The slots of the current settings that drive an output of this leftover. */
  private sharers(leftover: Slot): Slot[] {
    const held = outputs(leftover.actuator);
    return [...this.slots.values()].filter((s) => outputs(s.actuator).some((o) => held.includes(o)));
  }

  /** An output a leftover still holds is not switched on: the retries would switch it off again. */
  private refuseHeld(slot: Slot): void {
    for (const l of this.leftovers)
      if (this.sharers(l).includes(slot))
        throw new Error(`${l.actuator.id} failed to switch off: ${slot.actuator.id} uses its output and waits for it`);
  }

  /**
   * One driver call, with a time limit: an output that never answers must not hold up the others (B-050). An "off" is
   * always sent, also on top of one that has not answered. An "on" is not while anything is unanswered: the older call
   * could still land after it.
   */
  private write(slot: Slot, on: boolean): Promise<void> {
    const { pending } = slot;
    if (on && (pending.on || pending.off))
      return Promise.reject(new Error(`${slot.actuator.id} has not answered an earlier switch yet`));
    const key = on ? 'on' : 'off';
    pending[key]++;
    const call = slot.driver.set(on);
    const answered = () => void pending[key]--;
    call.then(answered, answered);
    return withTimeout(call, WRITE_TIMEOUT_MS, `${slot.actuator.id} did not answer`);
  }

  /**
   * Switches the relay off. A leftover's outputs that the current settings use end at the off level of those settings
   * (an active-low relay may have changed); its old driver writes only while an output is its alone.
   */
  private async writeOff(slot: Slot): Promise<void> {
    if (!this.leftovers.has(slot)) return this.write(slot, false);
    const sharers = this.sharers(slot);
    const taken = sharers.flatMap((s) => outputs(s.actuator));
    const own = !outputs(slot.actuator).every((o) => taken.includes(o));
    // The sharers last, also when the old driver fails half-way: it may have left one of their pins on.
    try {
      if (own) await this.write(slot, false);
    } finally {
      for (const s of sharers) await this.write(s, false);
    }
  }

  /** A failed switch-off; a slot dropped by new settings meanwhile is kept as a leftover. */
  private markStuck(slot: Slot): void {
    slot.on = true;
    slot.stuck = true;
    if (this.slots.get(slot.actuator.id) !== slot) this.leftovers.add(slot);
  }

  private mayBeOn(slot: Slot): void {
    this.markStuck(slot);
    slot.unconfirmed = true;
    slot.since = this.now();
  }

  has(id: string): boolean {
    return this.slots.has(id);
  }

  get(id: string): Actuator | undefined {
    return this.slots.get(id)?.actuator;
  }

  isOn(id: string): boolean {
    return this.slots.get(id)?.on ?? false;
  }

  active(): string[] {
    return [...new Set(this.all().flatMap((s) => (s.on ? [s.actuator.id] : [])))];
  }

  /**
   * Bounded pump run, queued behind any other pump. Returns the clamped duration at once; `done` settles when the
   * run is over: true if the pump ran, false if it never started (a stop came first, or switching on failed).
   */
  run(
    id: string,
    durationMs: number,
    source: ActuationSource,
    commandId: string | null = null,
  ): { durationMs: number; done: Promise<boolean> } {
    const slot = this.require(id);
    if (!slot.actuator.enabled) throw new Error(`${id} is disabled`);
    if (!isPump(slot.actuator.kind)) throw new Error(`${id} is not a pump`);
    if (!(slot.actuator.maxRunMs > 0)) throw new Error(`${id} has no run cap (maxRunMs): refusing to run it`);
    const stuck = this.stuckPump();
    if (stuck) throw new Error(`${stuck} failed to switch off: no pump runs until it does`);
    this.refuseHeld(slot);
    if (slot.busy) throw new Error(`${id} is already ${slot.busy}: wait for it to finish, or Stop all`);
    const ms = Math.max(0, Math.min(durationMs, slot.actuator.maxRunMs));
    const epoch = this.epoch;
    const { dropped } = slot;
    slot.busy = 'waiting';
    const queued = this.pumpQueue.then(
      () =>
        new Promise<boolean>((resolve) => {
          if (
            epoch !== this.epoch ||
            dropped !== slot.dropped ||
            !slot.actuator.enabled ||
            ms === 0 ||
            this.slots.get(id) !== slot
          )
            return resolve(false);
          const stuckBefore = this.stuckPump();
          if (stuckBefore) {
            this.reportFault(`${id} did not switch on: ${stuckBefore} failed to switch off`);
            return resolve(false);
          }
          slot.busy = 'running';
          void this.inTurn(slot, () => {
            // Only now: a switch-off that came before this run must not settle it.
            slot.release = resolve;
            return this.turnOn(slot, source, commandId, epoch).then(
              (on) => {
                if (on) slot.timer = setTimeout(() => void this.turnOff(slot, source, commandId), ms);
                else this.settle(slot, false);
              },
              (err: Error) => {
                // Whoever asked was only told "queued" (B-051). A run a stop dropped meanwhile is no fault.
                if (epoch === this.epoch) this.reportFault(`${id} did not switch on: ${err.message}`);
                this.settle(slot, false);
              },
            );
          });
        }),
    );
    const done = queued.finally(() => {
      if (dropped === slot.dropped) slot.busy = null; // else it is free already, or a newer run has it
    });
    this.pumpQueue = done;
    return { durationMs: ms, done };
  }

  /**
   * Switch kinds only (light, fan, water loop). With `forMs` it goes off again after that time, unless something else
   * switches it (or a stop) first: whoever switches it takes over (B-053).
   */
  async switch(
    id: string,
    on: boolean,
    source: ActuationSource,
    commandId: string | null = null,
    forMs: number | null = null,
  ): Promise<void> {
    const slot = this.require(id);
    if (!on) {
      if (slot.busy === 'waiting') {
        slot.dropped++;
        slot.busy = null;
      }
      return this.inTurn(slot, () => this.turnOff(slot, source, commandId));
    }
    if (!slot.actuator.enabled) throw new Error(`${id} is disabled`);
    if (isPump(slot.actuator.kind)) throw new Error(`${id} is a pump: use a bounded run`);
    const epoch = this.epoch;
    const done = await this.inTurn(slot, async () => {
      this.cancelTimer(slot);
      const isOn = await this.turnOn(slot, source, commandId, epoch);
      if (isOn && forMs !== null) slot.timer = setTimeout(() => void this.turnOff(slot, source, null), forMs);
      return isOn;
    });
    if (!done) throw new Error(`${id}: stopped while switching on`);
  }

  /** Runs a command for one output after the ones it was given before, whether those worked or failed. */
  private inTurn<T>(slot: Slot, command: () => Promise<T>): Promise<T> {
    const result = slot.turn.then(command);
    slot.turn = result.catch(() => {});
    return result;
  }

  /**
   * Switches off everything (or everything but `except`) and drops every queued run. Runs switching on right now
   * see the new epoch when their driver returns and switch straight off again.
   */
  async allOff(source: ActuationSource, except: (a: Actuator) => boolean = () => false): Promise<void> {
    this.epoch++;
    // All at once: an output that hangs must not keep the ones after it on (B-043).
    await Promise.all(
      this.all()
        .filter((slot) => (slot.on || slot.timer) && !except(slot.actuator))
        .map((slot) => this.turnOff(slot, source, null)),
    );
  }

  /**
   * Settles when every switch-on that is under way now has ended. After `allOff` each of them ends switched off (or
   * stuck). It waits as long as the driver does: bound it where that matters.
   */
  async settled(): Promise<void> {
    await Promise.allSettled(this.switchingOn.keys());
  }

  /**
   * Everything off, a switch-on under way included. One that does not answer in time counts as stuck, so it neither
   * holds up what comes next nor passes for off.
   */
  async offForGood(source: ActuationSource = 'safety'): Promise<void> {
    await this.allOff(source);
    await Promise.race([this.settled(), new Promise((r) => setTimeout(r, SWITCH_ON_WAIT_MS))]);
    await this.allOff(source);
    for (const slot of this.switchingOn.values()) this.mayBeOn(slot);
  }

  /** The agent stops: everything off, and nothing is ever switched on again, whoever asks. */
  shutDown(): Promise<void> {
    this.closed = true;
    return this.allOff('safety');
  }

  /**
   * Watchdog, on every tick: forces off any pump past its cap (in case a timer was lost) and retries any relay
   * whose switch-off failed. Returns the ids it switched off; one that failed again is in `stuck()`.
   */
  async watchdog(): Promise<string[]> {
    const acted: string[] = [];
    for (const slot of this.all()) {
      const cap = slot.actuator.maxRunMs;
      const overdue =
        slot.on && isPump(slot.actuator.kind) && slot.since !== null && this.now() - slot.since > cap + 1000;
      if (overdue || slot.stuck) {
        await this.turnOff(slot, 'safety', null);
        if (!slot.on) acted.push(slot.actuator.id);
      }
    }
    return acted;
  }

  /** Whether a switch-off of this actuator failed (it may still be on; the watchdog retries). */
  isStuck(id: string): boolean {
    return this.all().some((s) => s.stuck && s.actuator.id === id);
  }

  /** A pump whose relay failed to switch off, if any. */
  stuckPump(): string | null {
    for (const s of this.all()) if (s.stuck && isPump(s.actuator.kind)) return s.actuator.id;
    return null;
  }

  private require(id: string): Slot {
    const slot = this.slots.get(id);
    if (!slot) throw new Error(`unknown actuator ${id}`);
    return slot;
  }

  private turnOn(slot: Slot, source: ActuationSource, commandId: string | null, epoch: number): Promise<boolean> {
    const on = this.switchOn(slot, source, commandId, epoch).finally(() => this.switchingOn.delete(on));
    this.switchingOn.set(on, slot);
    return on;
  }

  /** Switches on unless a stop happened meanwhile (then it makes sure the relay is off). True when on. */
  private async switchOn(
    slot: Slot,
    source: ActuationSource,
    commandId: string | null,
    epoch: number,
  ): Promise<boolean> {
    if (this.closed) return false;
    // A stop came in while this waited its turn: never touch the relay.
    if (epoch !== this.epoch) return false;
    // A stuck slot only may be on: switching it on is a real write (a schedule or a hand asks for it).
    if (slot.on && !slot.stuck) return true;
    this.refuseHeld(slot);
    try {
      await this.write(slot, true);
    } catch (err) {
      // The write may have reached the relay although it reported an error (B-007, approved by the owner on
      // 2026-11-24): switch it off again; if that fails too, treat it like a failed switch-off (reported on, stuck:
      // no other pump runs, the watchdog retries off).
      const isOff = await this.write(slot, false).then(
        () => !slot.pending.on, // one that has not answered may still come on
        () => false,
      );
      if (!isOff && !slot.on) this.mayBeOn(slot); // already reported on: it stays as it was
      throw err;
    }
    if (epoch !== this.epoch || this.slots.get(slot.actuator.id) !== slot) {
      // A stop came in while the relay was switching on: it must not stay on.
      await this.write(slot, false).catch(() => this.markStuck(slot));
      return false;
    }
    const at = this.now();
    slot.stuck = false;
    slot.unconfirmed = false;
    slot.on = true;
    slot.since = at;
    slot.source = source;
    slot.commandId = commandId;
    this.report({ actuatorId: slot.actuator.id, state: 'on', at, ranMs: null, source, commandId });
    return true;
  }

  private cancelTimer(slot: Slot): void {
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
  }

  private async turnOff(slot: Slot, source: ActuationSource, commandId: string | null): Promise<void> {
    this.cancelTimer(slot);
    if (!slot.on) return this.settle(slot, false);
    try {
      await this.writeOff(slot);
    } catch {
      // The relay may still be on: keep it reported on; the watchdog retries on the next tick. Whoever waits on
      // this run is told it did not run cleanly, and no other pump runs meanwhile (one pump at a time).
      // Unless another switch-off worked meanwhile (B-050).
      if (slot.on) slot.stuck = true;
      this.settle(slot, false);
      return;
    }
    if (!slot.on) return this.settle(slot, false); // another switch-off was first, and recorded it
    // Its switch-on has not answered yet and may still take effect: not known to be off.
    if (slot.stuck && (slot.pending.on || [...this.switchingOn.values()].includes(slot)))
      return this.settle(slot, false);
    slot.stuck = false;
    const leftover = this.leftovers.delete(slot);
    const at = this.now();
    // After a failed switch-on it may never have run: no run time rather than a made-up one.
    const ranMs = slot.since !== null && !slot.unconfirmed ? at - slot.since : null;
    slot.unconfirmed = false;
    slot.on = false;
    slot.since = null;
    slot.source = source;
    slot.commandId = commandId;
    this.report({ actuatorId: slot.actuator.id, state: 'off', at, ranMs, source, commandId });
    this.settle(slot, true);
    if (leftover) await slot.driver.close?.().catch(() => {});
  }

  /** The relay is already switched: a failing event sink (the outbox insert) is reported, never allowed to unwind. */
  private report(a: Actuation): void {
    try {
      this.emit(a);
    } catch (err) {
      this.reportFault(
        `${a.actuatorId} switched ${a.state}, but the event was not recorded: ${(err as Error).message}`,
      );
    }
  }

  private reportFault(message: string): void {
    try {
      this.fault(message);
    } catch {
      // The fault sink may share the failing outbox: nothing more can be done here.
    }
  }

  private settle(slot: Slot, ran: boolean): void {
    const release = slot.release;
    slot.release = null;
    release?.(ran);
  }
}
