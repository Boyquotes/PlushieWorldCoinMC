import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { CmcListing } from '../coinmarketcap/coinmarketcap.types.js';
import { ListingsService, usdOf } from '../listings/listings.service.js';

const MAX_COINS = 8;
/** They are the other side of most trades: with them, those trades would count twice. */
const LEFT_OUT = 'stablecoin';

/** What was traded over 24 hours, in US dollars. */
export interface Volumes {
  cex: number;
  dex: number;
}

/** Where coins are traded, as the game receives it. */
export interface CexDex {
  /** Of `coinCount` coins, all together. */
  total: Volumes;
  coinCount: number;
  /** The most traded ones first. */
  coins: ({ symbol: string } & Volumes)[];
}

@Injectable()
export class CexDexService {
  constructor(private readonly listings: ListingsService) {}

  async get(): Promise<CexDex> {
    const listings = await this.listings.get();
    if (!listings) throw new ServiceUnavailableException('The volumes are not available now.');
    const coins = listings.filter(({ tags }) => !tags.includes(LEFT_OUT)).map(toCoin);
    const sum = (key: keyof Volumes) => coins.reduce((total, coin) => total + coin[key], 0);
    return {
      total: { cex: sum('cex'), dex: sum('dex') },
      coinCount: coins.length,
      coins: coins.sort((a, b) => b.cex + b.dex - (a.cex + a.dex)).slice(0, MAX_COINS),
    };
  }
}

function toCoin(listing: CmcListing): { symbol: string } & Volumes {
  const usd = usdOf(listing);
  return { symbol: listing.symbol, cex: usd?.cex_volume_24h ?? 0, dex: usd?.dex_volume_24h ?? 0 };
}
