import { followApi } from './follow.ts';

/** A DEX token. */
export interface DexToken {
  symbol: string;
  name: string;
  /** Its blockchain. */
  chain: string;
  usd: number;
  /** Percent over 24 hours. */
  change24h: number;
}

export interface DexLists {
  trending: DexToken[];
  /** The one that rose the most first. */
  gainers: DexToken[];
}

const POLL_MS = 60_000;

export function followDexLists(onLists: (lists: DexLists) => void) {
  followApi('/dex', parseDexLists, onLists, POLL_MS);
}

/** Null if both lists are empty or not valid. */
export function parseDexLists(value: unknown): DexLists | null {
  const { trending, gainers } = (value ?? {}) as Partial<Record<keyof DexLists, unknown>>;
  const lists = { trending: parseTokens(trending), gainers: parseTokens(gainers) };
  return lists.trending.length + lists.gainers.length > 0 ? lists : null;
}

function parseTokens(value: unknown): DexToken[] {
  if (!Array.isArray(value)) return [];
  return value.filter((token: Partial<DexToken> | null) =>
    ['symbol', 'name', 'chain'].every((key) => typeof token?.[key as keyof DexToken] === 'string') &&
    Number.isFinite(token?.usd) &&
    Number.isFinite(token?.change24h)
  );
}
