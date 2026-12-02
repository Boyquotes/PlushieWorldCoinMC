import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { COIN_IDS, coinId } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';
import { toLinks, type Link } from './link.js';

/** Links hardly ever change: at most one credit a day, whatever the plan. */
const MAX_AGE_MS = 24 * 3_600_000;

@Injectable()
export class LinksService {
  /** By CoinMarketCap id. */
  private readonly links: KeptValue<Map<number, Link[]>>;

  constructor(coinMarketCap: CoinMarketCapClient) {
    this.links = new KeptValue('Links', MAX_AGE_MS, async () => {
      const coins = await coinMarketCap.coinInfos(COIN_IDS);
      return new Map(coins.map((coin) => [coin.id, toLinks(coin)]));
    });
  }

  async getLinks(symbol: string): Promise<Link[]> {
    const id = coinId(symbol);
    const links = (await this.links.get())?.get(id);
    if (!links) throw new ServiceUnavailableException('The links are not available now.');
    return links;
  }
}
