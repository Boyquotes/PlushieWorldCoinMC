export interface RangeMs {
  min: number;
  max: number;
}

export interface BotScheduleConfig {
  /** Solo (1 real player): delay after entering before the first bot arrives. */
  soloFirstDelayMs: number;
  /** Solo: how long the first bot visit lasts. */
  soloFirstStayMs: RangeMs;
  /** Solo: cooldown after a bot leaves before the next bot arrives. */
  soloReturnDelayMs: RangeMs;
  /** Solo: how long subsequent bot visits last. */
  soloReturnStayMs: RangeMs;
  /** Multiplayer (>1 real player): wait between bot visits. */
  multiIntervalMs: RangeMs;
  /** Multiplayer (>1 real player): how long each bot visit lasts. */
  multiStayMs: RangeMs;
}

const SEC = 1_000;
const MIN = 60 * SEC;

/**
 * Tuned for coin-collector game pacing:
 * - Solo: quick companion arrival (45s) after the initial coin shower, lively 3–5 min visits,
 *   and crisp 2–3.5 min breathers so players experience multiple visitor coin-showers per session.
 * - Multiplayer (>1 real player): periodic 3.5–5 min "special guest" coin-shower visits lasting 2–3 min.
 */
export const DEFAULT_BOT_SCHEDULE: BotScheduleConfig = {
  soloFirstDelayMs: 45 * SEC,
  soloFirstStayMs: { min: 3 * MIN, max: 5 * MIN },
  soloReturnDelayMs: { min: 2 * MIN, max: 3.5 * MIN },
  soloReturnStayMs: { min: 2.5 * MIN, max: 4.5 * MIN },
  multiIntervalMs: { min: 3.5 * MIN, max: 5 * MIN },
  multiStayMs: { min: 2 * MIN, max: 3 * MIN },
};

export interface BotScheduleEvents {
  onSpawn(): void;
  onDespawn(): void;
}

/**
 * Decides when a visitor bot should arrive and depart based on the number of real players.
 * Shared between the multiplayer relay and solo mode.
 */
export class BotSchedule {
  private readonly config: BotScheduleConfig;
  private readonly events: BotScheduleEvents;
  private readonly random: () => number;
  private readonly now: () => number;

  private realPlayers = 0;
  private botActive = false;
  private hasVisitedSolo = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private deadline = 0;
  private stopped = false;

  constructor(
    events: BotScheduleEvents,
    config: Partial<BotScheduleConfig> = {},
    random: () => number = Math.random,
    now: () => number = () => Date.now()
  ) {
    this.events = events;
    this.config = { ...DEFAULT_BOT_SCHEDULE, ...config };
    this.random = random;
    this.now = now;
  }

  get isBotActive(): boolean {
    return this.botActive;
  }

  /** Call whenever a real human player joins or leaves the room (or starts solo). */
  setRealPlayerCount(count: number) {
    if (this.stopped) return;
    const prev = this.realPlayers;
    this.realPlayers = Math.max(0, count);

    if (this.realPlayers === 0) {
      this.clearTimer();
      if (this.botActive) {
        this.botActive = false;
        this.events.onDespawn();
      }
      return;
    }

    if (prev === 0) {
      // First real player(s) arrived: schedule the initial bot visit.
      const delay = this.realPlayers === 1 ? this.config.soloFirstDelayMs : this.pick(this.config.multiIntervalMs);
      this.scheduleSpawn(delay);
      return;
    }

    // Mode switch: solo (1) -> multiplayer (>1)
    if (prev === 1 && this.realPlayers > 1) {
      if (this.botActive) {
        // Don't let a long solo stay linger past the multiplayer stay cap.
        const remaining = this.deadline - this.now();
        if (remaining > this.config.multiStayMs.max) {
          this.scheduleDespawn(this.pick(this.config.multiStayMs));
        }
      } else {
        // Switch waiting spawn to multiplayer cadence so a bot doesn't crowd a newly joined friend.
        this.scheduleSpawn(this.pick(this.config.multiIntervalMs));
      }
      return;
    }

    // Mode switch: multiplayer (>1) -> solo (1)
    if (prev > 1 && this.realPlayers === 1 && !this.botActive) {
      const remaining = this.deadline - this.now();
      const soloWait = this.hasVisitedSolo ? this.pick(this.config.soloReturnDelayMs) : this.config.soloFirstDelayMs;
      if (remaining > soloWait) {
        this.scheduleSpawn(soloWait);
      }
    }
  }

  stop() {
    this.stopped = true;
    this.clearTimer();
    if (this.botActive) {
      this.botActive = false;
      this.events.onDespawn();
    }
  }

  private scheduleSpawn(delayMs: number) {
    this.clearTimer();
    const wait = Math.max(0, Math.round(delayMs));
    this.deadline = this.now() + wait;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.stopped || this.realPlayers === 0) return;
      this.botActive = true;
      const stayMs = this.nextStayMs();
      this.events.onSpawn();
      if (!this.stopped && this.botActive) this.scheduleDespawn(stayMs);
    }, wait);
  }

  private scheduleDespawn(stayMs: number) {
    this.clearTimer();
    const wait = Math.max(0, Math.round(stayMs));
    this.deadline = this.now() + wait;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.stopped || !this.botActive) return;
      this.botActive = false;
      this.events.onDespawn();
      if (!this.stopped && this.realPlayers > 0) {
        const nextDelay =
          this.realPlayers === 1 ? this.pick(this.config.soloReturnDelayMs) : this.pick(this.config.multiIntervalMs);
        this.scheduleSpawn(nextDelay);
      }
    }, wait);
  }

  private nextStayMs(): number {
    if (this.realPlayers === 1) {
      const range = this.hasVisitedSolo ? this.config.soloReturnStayMs : this.config.soloFirstStayMs;
      this.hasVisitedSolo = true;
      return this.pick(range);
    }
    return this.pick(this.config.multiStayMs);
  }

  private pick({ min, max }: RangeMs): number {
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    return low + this.random() * (high - low);
  }

  private clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
