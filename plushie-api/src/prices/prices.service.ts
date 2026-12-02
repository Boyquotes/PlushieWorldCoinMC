import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcQuotedCoin } from '../coinmarketcap/coinmarketcap.types.js';
import { COIN_IDS, coinId } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import type { Price } from './price.js';

type FreshPrice = Omit<Price, 'stale'>;

@Injectable()
export class PricesService {
  /** By CoinMarketCap id. */
  private readonly prices: KeptValue<Map<number, FreshPrice>>;

  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) config: Config) {
    this.prices = new KeptValue('Prices', config.plan.priceRefreshSeconds * 1000, async () => {
      const coins = await coinMarketCap.latestQuotes(COIN_IDS);
      return new Map(coins.map((coin) => [coin.id, toPrice(coin)]));
    });
  }

  async getPrice(symbol: string): Promise<Price> {
    const id = coinId(symbol);
    const price = (await this.prices.get())?.get(id);
    if (!price) throw new ServiceUnavailableException('The price is not available now.');
    return { ...price, stale: this.prices.stale };
  }
}

function toPrice({ id, name, symbol, cmc_rank, quote }: CmcQuotedCoin): FreshPrice {
  const usd = quote.find((entry) => entry.symbol === 'USD');
  if (!usd) throw new Error(`CoinMarketCap sent no US dollar price for coin ${id}.`);
  return {
    symbol,
    name,
    rank: cmc_rank,
    usd: usd.price,
    change24h: usd.percent_change_24h,
    updatedAt: usd.last_updated,
  };
}
