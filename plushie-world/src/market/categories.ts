import { followApi } from './follow.ts';

export interface CategoryCoin {
  symbol: string;
  name: string;
  usd: number;
  /** Percent. */
  change24h: number | null;
}
/** A category of coins, and its best ranked ones. */
export interface Category {
  id: string;
  /** CoinMarketCap's, in English. */
  name: string;
  coinCount: number;
  /** In US dollars. */
  marketCap: number | null;
  coins: CategoryCoin[];
}

/** Calls `onCategories` with them, then each time they are asked again. */
export function followCategories(onCategories: (categories: Category[]) => void) {
  followApi('/categories', parseCategories, onCategories);
}

/** The valid ones of those received; null if there are none. */
export function parseCategories(value: unknown): Category[] | null {
  if (!Array.isArray(value)) return null;
  const categories = value.map(parseCategory).filter((category) => category !== null);
  return categories.length > 0 ? categories : null;
}

function parseCategory(value: unknown): Category | null {
  if (!value || typeof value !== 'object') return null;
  const { id, name, coinCount, marketCap, coins } = value as Category;
  if (typeof id !== 'string' || typeof name !== 'string' || !Number.isFinite(coinCount) || !Array.isArray(coins)) return null;
  return {
    id,
    name,
    coinCount,
    marketCap: Number.isFinite(marketCap) ? marketCap : null,
    coins: coins.filter(isCoin).map((coin) => ({ ...coin, change24h: Number.isFinite(coin.change24h) ? coin.change24h : null })),
  };
}

function isCoin(coin: CategoryCoin | null): boolean {
  return typeof coin?.symbol === 'string' && typeof coin.name === 'string' && Number.isFinite(coin.usd);
}
