/** What each chart asks of CoinMarketCap, and how old it may get (its last point is always the price of now). */
export interface ChartKind {
  interval: string;
  count: number;
  /** How far back it goes. */
  days: number;
  maxAgeMs: number;
}

const HOUR_MS = 3_600_000;

/** A chart costs one credit for each 100 points: 1, 2, 2, 4, and 8. */
export const CHARTS: Readonly<Record<string, ChartKind>> = {
  '24h': { interval: '15m', count: 96, days: 1, maxAgeMs: HOUR_MS / 2 },
  '7d': { interval: '1h', count: 168, days: 7, maxAgeMs: 3 * HOUR_MS },
  '30d': { interval: '6h', count: 120, days: 30, maxAgeMs: 6 * HOUR_MS },
  '1y': { interval: 'daily', count: 365, days: 365, maxAgeMs: 24 * HOUR_MS },
  all: { interval: 'weekly', count: 800, days: 5600, maxAgeMs: 24 * HOUR_MS },
};

export interface ChartPoint {
  /** Milliseconds since 1970. */
  time: number;
  usd: number;
}

/** A coin's prices over a period, the oldest first, as the game receives them. */
export interface Chart {
  coinId: number;
  symbol: string;
  period: string;
  points: ChartPoint[];
}

/** The charts there are with the plan in use. */
export interface ChartList {
  coinIds: number[];
  periods: string[];
}
