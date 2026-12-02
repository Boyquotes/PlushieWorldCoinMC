import { Injectable } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcCoinInfo } from '../coinmarketcap/coinmarketcap.types.js';
import { COIN_IDS } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';

/** Pages and logos hardly ever change: at most one credit a day, whatever the plan. */
const MAX_AGE_MS = 24 * 3_600_000;

/** What hardly ever changes about the coins, asked for once for all those who use it. */
@Injectable()
export class CoinInfoService {
  /** By CoinMarketCap id. */
  private readonly infos: KeptValue<Map<number, CmcCoinInfo>>;

  constructor(coinMarketCap: CoinMarketCapClient) {
    this.infos = new KeptValue('Coin infos', MAX_AGE_MS, async () => {
      const coins = await coinMarketCap.coinInfos(COIN_IDS);
      return new Map(coins.map((coin) => [coin.id, coin]));
    });
  }

  /** Null if it is not available now. */
  async get(id: number): Promise<CmcCoinInfo | null> {
    return (await this.infos.get())?.get(id) ?? null;
  }
}
