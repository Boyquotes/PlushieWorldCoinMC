import { getFromApi } from './api.ts';

/** A coin's price and rank, as plushie-api sends it. */
export interface Price {
  symbol: string;
  /** By market cap, 1 for the largest; null if not known. */
  rank: number | null;
  usd: number;
  /** Percent; null if not known. */
  change24h: number | null;
  /** True if it should have been renewed, but could not. */
  stale: boolean;
}

/** Asking often is free: plushie-api answers from its memory, where streamed prices change every 5 seconds or so. */
const POLL_MS = 5_000;

/** Follows a coin's price until `signal` says to stop; `onPrice` gets null while plushie-api does not give it. */
export function followPrice(coinId: number, onPrice: (price: Price | null) => void, signal: AbortSignal) {
  const poll = async () => {
    // Nobody is looking: no need to spend the plan's credits.
    if (document.hidden) return;
    const price = parsePrice(await getFromApi(`/prices/${coinId}`));
    if (!signal.aborted) onPrice(price);
  };
  void poll();
  const timer = setInterval(() => void poll(), POLL_MS);
  signal.addEventListener('abort', () => clearInterval(timer));
  document.addEventListener('visibilitychange', () => void poll(), { signal });
}

/** A price received, or null if it is not a valid one. */
export function parsePrice(value: unknown): Price | null {
  if (!value || typeof value !== 'object') return null;
  const { symbol, rank, usd, change24h, stale } = value as Price;
  if (typeof symbol !== 'string' || !Number.isFinite(usd)) return null;
  return {
    symbol,
    rank: Number.isInteger(rank) ? rank : null,
    usd,
    change24h: Number.isFinite(change24h) ? change24h : null,
    stale: stale === true,
  };
}
