import { followApi } from './follow.ts';

/** A closed candle, in US dollars. */
export interface Candle {
  /** When it opened, in milliseconds since 1970. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** A coin's last candles, the oldest first, and its price of now. */
export interface Candles {
  symbol: string;
  interval: string;
  candles: Candle[];
  usd: number;
}

/** The price of now moves the last candle: plushie-api answers from its memory. */
const POLL_MS = 10_000;

export function followCandles(onCandles: (candles: Candles) => void) {
  followApi('/candles', parseCandles, onCandles, POLL_MS);
}

/** Null if they are not valid: two candles at least. */
export function parseCandles(value: unknown): Candles | null {
  const { symbol, interval, candles, usd } = (value ?? {}) as Partial<Candles>;
  if (typeof symbol !== 'string' || typeof interval !== 'string' || !Array.isArray(candles) || !Number.isFinite(usd)) return null;
  const valid = candles.filter((candle: Partial<Candle> | null) =>
    [candle?.time, candle?.open, candle?.high, candle?.low, candle?.close].every(Number.isFinite)
  );
  return valid.length >= 2 ? { symbol, interval, candles: valid, usd: usd! } : null;
}
