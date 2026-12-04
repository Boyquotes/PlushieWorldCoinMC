import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcCategory, CmcListing } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import { ListingsService, usdOf } from '../listings/listings.service.js';
import { CATEGORIES } from './categories.js';

const MAX_COINS = 10;

export interface CategoryCoin {
  symbol: string;
  name: string;
  usd: number;
  /** Percent; null if it is not known. */
  change24h: number | null;
}

/** A category and its main coins, as the game receives it. */
export interface Category {
  id: string;
  /** CoinMarketCap's, in English. */
  name: string;
  coinCount: number;
  /** In US dollars; null if it is not known. */
  marketCap: number | null;
  /** The best ranked first, as CoinMarketCap's page of the category. */
  coins: CategoryCoin[];
}

@Injectable()
export class CategoriesService {
  private readonly kept: KeptValue<CmcCategory[]>;

  constructor(
    coinMarketCap: CoinMarketCapClient,
    private readonly listings: ListingsService,
    @Inject(CONFIG) { plan }: Config
  ) {
    // The categories' own figures: a few credits each time.
    this.kept = new KeptValue('Categories', plan.refresh.categories, () => coinMarketCap.categories());
  }

  /** Those of the panel that have coins among the best ranked: asking for each one's would cost a credit each. */
  async getAll(): Promise<Category[]> {
    const [all, listings] = await Promise.all([this.kept.get(), this.listings.get()]);
    if (!all || !listings) throw new ServiceUnavailableException('The categories are not available now.');
    return CATEGORIES.flatMap(({ id, tag }) => {
      const category = all.find((one) => one.id === id);
      const coins = listings.filter(({ tags }) => tags.includes(tag));
      return category && coins.length > 0 ? [toCategory(category, coins)] : [];
    });
  }
}

function toCategory({ id, name, num_tokens, market_cap }: CmcCategory, listings: readonly CmcListing[]): Category {
  const coins = listings.map(toCoin).filter((coin) => coin !== null);
  return { id, name, coinCount: num_tokens, marketCap: market_cap, coins: coins.slice(0, MAX_COINS) };
}

/** Null for a coin without a price. */
function toCoin(listing: CmcListing): CategoryCoin | null {
  const usd = usdOf(listing);
  if (typeof usd?.price !== 'number') return null;
  return { symbol: listing.symbol, name: listing.name, usd: usd.price, change24h: usd.percent_change_24h };
}
