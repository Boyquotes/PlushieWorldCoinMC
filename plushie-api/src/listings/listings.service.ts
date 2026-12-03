import { Injectable } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcListing } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';

/** As many as one credit gives. */
const COUNT = 250;
/** One credit an hour at most: 744 a month. */
const MAX_AGE_MS = 3_600_000;

/** The coins ranked best, asked for once for all those who use them. */
@Injectable()
export class ListingsService {
  private readonly kept: KeptValue<CmcListing[]>;

  constructor(coinMarketCap: CoinMarketCapClient) {
    this.kept = new KeptValue('Listings', MAX_AGE_MS, () => coinMarketCap.listings(COUNT));
  }

  /** The best ranked first; null if they are not available. */
  get(): Promise<CmcListing[] | null> {
    return this.kept.get();
  }
}

/** A coin's figures in US dollars. */
export const usdOf = ({ quote }: CmcListing) => quote.find(({ symbol }) => symbol === 'USD');
