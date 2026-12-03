export interface IndicatorPoint {
  /** Milliseconds since 1970. */
  time: number;
  value: number;
}

/** A figure of the whole market and its last days, as the game receives it. */
export interface Indicator {
  id: string;
  name: string;
  /** US dollars, percent of the whole market, or a number of its own. */
  unit: 'usd' | 'percent' | 'index';
  value: number;
  /** Over 24 hours: in percent of the value, or in points for a value in percent; null if CoinMarketCap does not say. */
  change24h: number | null;
  /** What the value means, or where it comes from. */
  note: string | null;
  /** One for each day, the oldest first, and the value of now at the end; none if CoinMarketCap has no history. */
  points: IndicatorPoint[];
}
