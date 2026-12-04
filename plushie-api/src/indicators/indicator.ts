export interface IndicatorPoint {
  /** Milliseconds since 1970. */
  time: number;
  value: number;
}

/** A figure of the whole market and its last days, as the game receives it. */
export interface Indicator {
  id: string;
  name: string;
  /** US dollars, percent of the whole market, a number of its own, or how many there are. */
  unit: 'usd' | 'percent' | 'index' | 'count';
  value: number;
  /** Over 24 hours: in percent of the value, or in points for a value in percent; null if CoinMarketCap does not say. */
  change24h: number | null;
  /** Over the last hour, in percent of the value: for TOTAL, TOTAL2, and TOTAL3 only, from the 250 best ranked coins; null otherwise. */
  change1h: number | null;
  /** What was traded over 24 hours, in US dollars, beside a value that is something else; null if there is none. */
  volume24h: number | null;
  /** What the value means, or where it comes from. */
  note: string | null;
  /** One for each day, the oldest first, and the value of now at the end; none if CoinMarketCap has no history. */
  points: IndicatorPoint[];
}

/** A coin's part of an index, as the game receives it. */
export interface Weight {
  symbol: string;
  name: string;
  percent: number;
}
