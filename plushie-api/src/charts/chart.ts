/** What each chart asks of CoinMarketCap; how old it may get is the plan's chart-<period> (its last point is always the price of now). */
export interface ChartKind {
  interval: string;
  count: number;
  /** How far back it goes. */
  days: number;
}

/** A chart costs one credit for each 100 points: 1, 2, 2, 4, and 8. */
export const CHARTS: Readonly<Record<string, ChartKind>> = {
  '24h': { interval: '15m', count: 96, days: 1 },
  '7d': { interval: '1h', count: 168, days: 7 },
  '30d': { interval: '6h', count: 120, days: 30 },
  '1y': { interval: 'daily', count: 365, days: 365 },
  all: { interval: 'weekly', count: 800, days: 5600 },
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
