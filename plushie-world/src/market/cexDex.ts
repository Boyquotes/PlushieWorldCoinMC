import { followApi } from './follow.ts';

/** What was traded over 24 hours, in US dollars. */
export interface Volumes {
  cex: number;
  dex: number;
}
export interface CexDex {
  /** Of `coinCount` coins, all together. */
  total: Volumes;
  coinCount: number;
  /** The most traded ones first. */
  coins: ({ symbol: string } & Volumes)[];
}

/** Calls `onVolumes` with them, then each time they are asked again. */
export function followCexDex(onVolumes: (volumes: CexDex) => void) {
  followApi('/cex-dex', parseCexDex, onVolumes);
}

/** Without the coins that are not valid; null if the rest is not. */
export function parseCexDex(value: unknown): CexDex | null {
  if (!value || typeof value !== 'object') return null;
  const { total, coinCount, coins } = value as CexDex;
  if (!isVolumes(total) || !Number.isFinite(coinCount) || !Array.isArray(coins)) return null;
  return { total, coinCount, coins: coins.filter((coin) => isVolumes(coin) && typeof coin.symbol === 'string') };
}

function isVolumes(value: Volumes | null | undefined): boolean {
  return Number.isFinite(value?.cex) && Number.isFinite(value?.dex);
}
