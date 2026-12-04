import { followApi } from './follow.ts';

/** A coin of a list. */
export interface ListedCoin {
  symbol: string;
  name: string;
  /** By market cap; null if it is not ranked. */
  rank: number | null;
  usd: number;
  /** Percent over 24 hours; null if not known. */
  change24h: number | null;
}

/** The coins that rose and fell the most over 24 hours, the largest first. */
export interface Movers {
  gainers: ListedCoin[];
  losers: ListedCoin[];
}

/** plushie-api renews them every few minutes: asking it often costs nothing. */
const POLL_MS = 60_000;

/** Calls `onCoins` with the coins most searched for on CoinMarketCap, then each time they are asked again. */
export function followTrending(onCoins: (coins: ListedCoin[]) => void) {
  followApi('/trending', parseCoins, onCoins, POLL_MS);
}

export function followMovers(onMovers: (movers: Movers) => void) {
  followApi('/gainers-losers', parseMovers, onMovers, POLL_MS);
}

/** The valid ones of those received; null if there are none. */
export function parseCoins(value: unknown): ListedCoin[] | null {
  if (!Array.isArray(value)) return null;
  const coins = value.map(parseCoin).filter((coin) => coin !== null);
  return coins.length > 0 ? coins : null;
}

export function parseMovers(value: unknown): Movers | null {
  const { gainers, losers } = (value ?? {}) as Partial<Record<keyof Movers, unknown>>;
  const [up, down] = [parseCoins(gainers), parseCoins(losers)];
  return up || down ? { gainers: up ?? [], losers: down ?? [] } : null;
}

function parseCoin(value: unknown): ListedCoin | null {
  const { symbol, name, rank, usd, change24h } = (value ?? {}) as Partial<ListedCoin>;
  if (typeof symbol !== 'string' || typeof name !== 'string' || !Number.isFinite(usd)) return null;
  return {
    symbol,
    name,
    rank: Number.isInteger(rank) ? rank! : null,
    usd: usd!,
    change24h: Number.isFinite(change24h) ? change24h! : null,
  };
}
