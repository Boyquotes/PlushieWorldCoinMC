import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcDexToken } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** On each list. */
const COUNT = 10;
/** Asked for, as some are the same token on several chains, or rose too much to be believed. */
const ASKED = 20;
/**
 * Anyone can make a DEX token, named as they like: without this, the lists are full of copies of known tokens and of
 * tokens of a day. In US dollars, and minutes for the age (a week).
 */
const FILTER = { minLiquidity: 500_000, minMarketCap: 5_000_000, auditPassed: true, social: true, minAge: 7 * 24 * 60 };
/** A rise above this (×11 in a day) is that of a token with almost no price the day before. */
const MAX_RISE = 10;

/** A DEX token, as the game receives it. */
export interface DexToken {
  symbol: string;
  name: string;
  /** Its blockchain's name. */
  chain: string;
  usd: number;
  /** Percent over 24 hours. */
  change24h: number;
  /** In US dollars. */
  liquidity: number;
}

export interface DexLists {
  /** The most traded and looked at on DEXs first, as CoinMarketCap ranks them. */
  trending: DexToken[];
  /** The one that rose the most over 24 hours first. */
  gainers: DexToken[];
}

/** Two of CoinMarketCap's DEX lists: plans above basic. */
@Injectable()
export class DexService {
  private readonly kept: KeptValue<DexLists> | null = null;

  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    const maxAge = plan.refresh.dex;
    if (!maxAge) return;
    // Two credits each time.
    this.kept = new KeptValue('DEX lists', maxAge, async () => {
      const query = { pageSize: ASKED, interval: '24h', filter: FILTER };
      const [trending, rising] = await Promise.all([
        coinMarketCap.dexTokens('tokens/trending/list', query),
        coinMarketCap.dexTokens('gainer-loser/list', { ...query, sortType: 'desc' }),
      ]);
      const gainers = toTokens(rising).filter(({ change24h }) => change24h > 0 && change24h <= MAX_RISE * 100);
      return { trending: toTokens(trending).slice(0, COUNT), gainers: gainers.slice(0, COUNT) };
    });
  }

  async get(): Promise<DexLists> {
    if (!this.kept) throw new NotFoundException('The DEX lists are not in this plan.');
    const lists = await this.kept.get();
    if (!lists) throw new ServiceUnavailableException('The DEX lists are not available now.');
    return lists;
  }
}

/** Each token once (the first chain listed), without those whose figures are missing. */
export function toTokens(tokens: readonly CmcDexToken[]): DexToken[] {
  const seen = new Set<string>();
  return tokens.flatMap(({ n, sym, plt, p, ch24h, liqUsd }) => {
    const token = { symbol: sym, name: n, chain: plt, usd: Number(p), change24h: Number(ch24h) * 100, liquidity: Number(liqUsd) };
    const key = `${n}|${sym}`;
    if (seen.has(key) || ![token.usd, token.change24h, token.liquidity].every(Number.isFinite)) return [];
    seen.add(key);
    return [token];
  });
}
