import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcTrendingCoin } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** On each list. */
const COUNT = 10;
/** As many as one credit gives: rises and falls are asked for among these. */
const MOVERS_ASKED = 250;
/**
 * Only the coins ranked this well rise or fall on the panel: CoinMarketCap's own list goes down to coins with $50,000 of
 * volume, whose moves are those of a few trades.
 */
const MOVERS_BEST_RANK = 500;

/** A coin of a list, as the game receives it. */
export interface ListedCoin {
  symbol: string;
  name: string;
  /** By market cap; null if it is not ranked. */
  rank: number | null;
  usd: number;
  /** Percent over 24 hours; null if it is not known. */
  change24h: number | null;
}

export interface NewCoin extends ListedCoin {
  /** ISO 8601 timestamp when CoinMarketCap added it; null if not known. */
  addedAt: string | null;
}

export interface Movers {
  /** The one that rose the most first. */
  gainers: ListedCoin[];
  /** The one that fell the most first. */
  losers: ListedCoin[];
}

/** The coins most searched for, most visited, recently added, and biggest movers on CoinMarketCap: plans above basic. */
@Injectable()
export class TrendingService {
  private readonly trending: KeptValue<ListedCoin[]> | null = null;
  private readonly movers: KeptValue<Movers> | null = null;
  private readonly mostVisited: KeptValue<ListedCoin[]> | null = null;
  private readonly recentlyAdded: KeptValue<NewCoin[]> | null = null;

  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    const {
      trending,
      'gainers-losers': moversAge,
      'most-visited': visitedAge,
      'recently-added': addedAge,
    } = plan.refresh;
    // One credit each time.
    if (trending) {
      this.trending = new KeptValue('Trending', trending, async () => toCoins(await coinMarketCap.trending(COUNT)));
    }
    // Two credits each time.
    if (moversAge) {
      this.movers = new KeptValue('Gainers and losers', moversAge, async () => {
        const [rising, falling] = await Promise.all([
          coinMarketCap.gainersLosers(MOVERS_ASKED, 'desc'),
          coinMarketCap.gainersLosers(MOVERS_ASKED, 'asc'),
        ]);
        return { gainers: bestMoves(rising, 1), losers: bestMoves(falling, -1) };
      });
    }
    // One credit each time.
    if (visitedAge) {
      this.mostVisited = new KeptValue('Most visited', visitedAge, async () =>
        toCoins(await coinMarketCap.mostVisited(COUNT))
      );
    }
    // One credit each time: ask for more so 10 with prices remain.
    if (addedAge) {
      this.recentlyAdded = new KeptValue('Recently added', addedAge, async () =>
        toNewCoins(await coinMarketCap.recentlyAdded(COUNT * 3)).slice(0, COUNT)
      );
    }
  }

  async getTrending(): Promise<ListedCoin[]> {
    return available(this.trending, 'trending coins');
  }

  async getMovers(): Promise<Movers> {
    return available(this.movers, 'gainers and losers');
  }

  async getMostVisited(): Promise<ListedCoin[]> {
    return available(this.mostVisited, 'most visited coins');
  }

  async getRecentlyAdded(): Promise<NewCoin[]> {
    return available(this.recentlyAdded, 'recently added coins');
  }
}

/** Throws if the plan does not have it, or if there is none yet. */
async function available<T>(kept: KeptValue<T> | null, what: string): Promise<T> {
  if (!kept) throw new NotFoundException(`The ${what} are not in this plan.`);
  const value = await kept.get();
  if (!value) throw new ServiceUnavailableException(`The ${what} are not available now.`);
  return value;
}

function toCoins(coins: readonly CmcTrendingCoin[]): ListedCoin[] {
  return coins.flatMap(({ symbol, name, cmc_rank, quote }) => {
    const usd = quote.USD?.price;
    if (typeof usd !== 'number') return [];
    return [{ symbol, name, rank: cmc_rank, usd, change24h: quote.USD?.percent_change_24h ?? null }];
  });
}

function toNewCoins(coins: readonly CmcTrendingCoin[]): NewCoin[] {
  return coins.flatMap(({ symbol, name, cmc_rank, date_added, quote }) => {
    const usd = quote.USD?.price;
    if (typeof usd !== 'number') return [];
    const addedAt = typeof date_added === 'string' && Number.isFinite(Date.parse(date_added)) ? date_added : null;
    return [{ symbol, name, rank: cmc_rank, usd, change24h: quote.USD?.percent_change_24h ?? null, addedAt }];
  });
}

/** `sign`: 1 for rises, -1 for falls; CoinMarketCap's order is only rough. */
export function bestMoves(coins: readonly CmcTrendingCoin[], sign: 1 | -1): ListedCoin[] {
  return toCoins(coins.filter(({ cmc_rank }) => cmc_rank !== null && cmc_rank <= MOVERS_BEST_RANK))
    .filter(({ change24h }) => change24h !== null && Math.sign(change24h) === sign)
    .sort((a, b) => sign * ((b.change24h ?? 0) - (a.change24h ?? 0)))
    .slice(0, COUNT);
}
