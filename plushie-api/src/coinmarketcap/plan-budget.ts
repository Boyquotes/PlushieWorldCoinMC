import type { Plan } from '../config/config.js';

const MINUTE_MS = 60_000;
/**
 * The last part of the month's credits, kept for the boxes and the panels: below it, no other coin can be searched for
 * until the credits start again.
 */
export const RESERVE_SHARE = 0.1;

/** The plan has nothing left for now. */
export class BudgetExceededError extends Error {}

/** Counts what is spent of the plan: requests over the last minute, credits over the month. */
export class PlanBudget {
  private requestTimes: number[] = [];
  private creditsUsed = 0;
  /** When the month's credits start again, as CoinMarketCap says; null until it does. */
  creditsResetAt: string | null = null;

  constructor(readonly plan: Plan) {}

  get requestsLeftThisMinute(): number {
    const aMinuteAgo = Date.now() - MINUTE_MS;
    this.requestTimes = this.requestTimes.filter((time) => time > aMinuteAgo);
    return Math.max(0, this.plan.requestsPerMinute - this.requestTimes.length);
  }

  /** Whole: a streamed price costs a part of one. */
  get creditsLeftThisMonth(): number {
    return Math.max(0, Math.floor(this.plan.creditsPerMonth - this.creditsUsed));
  }

  /** Only this month's last tenth of the credits is left. */
  get inReserve(): boolean {
    return this.creditsLeftThisMonth <= this.plan.creditsPerMonth * RESERVE_SHARE;
  }

  /** Takes one request from this minute's, or throws. */
  takeRequest() {
    if (this.requestsLeftThisMinute === 0) throw new BudgetExceededError('No request left this minute.');
    this.requestTimes.push(Date.now());
  }

  /** Throws if the month's credits are spent. */
  requireCredits() {
    if (this.creditsLeftThisMonth === 0) throw new BudgetExceededError('No credit left this month.');
  }

  spendCredits(credits: number) {
    this.creditsUsed += credits;
  }

  /** What CoinMarketCap says was used this month, by everything that uses the key. */
  setCreditsUsed(credits: number) {
    this.creditsUsed = credits;
  }
}
