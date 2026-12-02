import { getFromApi } from './api.ts';

/** A coin found in CoinMarketCap's list, as plushie-api sends it. */
export interface CoinSummary {
  id: number;
  symbol: string;
  name: string;
  /** By market cap; null if not known. */
  rank: number | null;
}

/** The coins found with this text; null if plushie-api does not answer. */
export async function findCoins(text: string): Promise<CoinSummary[] | null> {
  const answer = await getFromApi(`/coins?search=${encodeURIComponent(text)}`);
  return Array.isArray(answer) ? answer.map(parseCoin).filter((coin) => coin !== null) : null;
}

/** A coin received, or null if it is not a valid one. */
export function parseCoin(value: unknown): CoinSummary | null {
  if (!value || typeof value !== 'object') return null;
  const { id, symbol, name, rank } = value as CoinSummary;
  if (!Number.isInteger(id) || typeof symbol !== 'string' || typeof name !== 'string') return null;
  return { id, symbol, name, rank: Number.isInteger(rank) ? rank : null };
}
