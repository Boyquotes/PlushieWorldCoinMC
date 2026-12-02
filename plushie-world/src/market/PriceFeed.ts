import { getFromApi } from './api.ts';

/** A coin's price and rank, as plushie-api sends it. */
export interface Price {
  symbol: string;
  /** By market cap, 1 for the largest; null if not known. */
  rank: number | null;
  usd: number;
  /** Percent. */
  change24h: number;
  /** True if it should have been renewed, but could not. */
  stale: boolean;
}

/** Asking often is free: plushie-api answers from its memory. */
const POLL_MS = 15_000;

/** Follows a coin's price; `onPrice` gets null while plushie-api does not answer. */
export class PriceFeed {
  private readonly symbol: string;
  private readonly onPrice: (price: Price | null) => void;

  constructor(symbol: string, onPrice: (price: Price | null) => void) {
    this.symbol = symbol;
    this.onPrice = onPrice;
  }

  start() {
    void this.poll();
    setInterval(() => void this.poll(), POLL_MS);
    document.addEventListener('visibilitychange', () => void this.poll());
  }

  private async poll() {
    // Nobody is looking: no need to spend the plan's credits.
    if (document.hidden) return;
    this.onPrice(parsePrice(await getFromApi(`/prices/${this.symbol}`)));
  }
}

/** A price received, or null if it is not a valid one. */
export function parsePrice(value: unknown): Price | null {
  if (!value || typeof value !== 'object') return null;
  const { symbol, rank, usd, change24h, stale } = value as Price;
  if (typeof symbol !== 'string' || !Number.isFinite(usd) || !Number.isFinite(change24h)) return null;
  return { symbol, rank: Number.isInteger(rank) ? rank : null, usd, change24h, stale: stale === true };
}
