import { followApi } from './follow.ts';

/** A coin's part of the CoinMarketCap 20 index. */
export interface Weight {
  symbol: string;
  name: string;
  percent: number;
}

/** Calls `onWeights` with them, the heaviest first, then each time they are asked again. */
export function followCmc20(onWeights: (weights: Weight[]) => void) {
  followApi('/indicators/cmc20', parseWeights, onWeights);
}

/** The valid ones of those received; null if there are none. */
export function parseWeights(value: unknown): Weight[] | null {
  if (!Array.isArray(value)) return null;
  const weights = (value as (Weight | null)[]).filter(
    (weight) => typeof weight?.symbol === 'string' && typeof weight.name === 'string' && Number.isFinite(weight.percent)
  );
  return weights.length > 0 ? (weights as Weight[]) : null;
}
