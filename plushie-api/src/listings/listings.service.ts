import { Inject, Injectable } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcListing } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** As many as one credit gives. */
const COUNT = 250;

/** The coins ranked best, asked for once for all those who use them. */
@Injectable()
export class ListingsService {
  private readonly kept: KeptValue<CmcListing[]>;

  /** One credit each time. */
  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    this.kept = new KeptValue('Listings', plan.refresh.listings, () => coinMarketCap.listings(COUNT));
  }

  /** The best ranked first; null if they are not available. */
  get(): Promise<CmcListing[] | null> {
    return this.kept.get();
  }
}

/** A coin's figures in US dollars. */
export const usdOf = ({ quote }: CmcListing) => quote.find(({ symbol }) => symbol === 'USD');
