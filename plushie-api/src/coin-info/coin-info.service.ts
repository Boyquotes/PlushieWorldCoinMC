import { Injectable } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcCoinInfo } from '../coinmarketcap/coinmarketcap.types.js';
import { COIN_IDS } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';

type Infos = KeptValue<Map<number, CmcCoinInfo>>;

/** Pages and logos hardly ever change: at most one credit a day, whatever the plan; and one for each coin searched for. */
const MAX_AGE_MS = 24 * 3_600_000;

/** What hardly ever changes about the coins, asked for once for all those who use it. */
@Injectable()
export class CoinInfoService {
  /** Those of the game's boxes, and each other coin's. */
  private readonly boxes: Infos;
  private readonly others = new Map<number, Infos>();

  constructor(private readonly coinMarketCap: CoinMarketCapClient) {
    this.boxes = this.keep('Coin infos', COIN_IDS);
  }

  /** Null if it is not available now. */
  async get(id: number): Promise<CmcCoinInfo | null> {
    const infos = COIN_IDS.includes(id) ? this.boxes : this.keptOther(id);
    return (await infos.get())?.get(id) ?? null;
  }

  private keptOther(id: number): Infos {
    const kept = this.others.get(id) ?? this.keep(`Coin info ${id}`, [id]);
    this.others.set(id, kept);
    return kept;
  }

  private keep(name: string, ids: readonly number[]): Infos {
    return new KeptValue(name, MAX_AGE_MS, async () => {
      const coins = await this.coinMarketCap.coinInfos(ids);
      return new Map(coins.map((coin) => [coin.id, coin]));
    });
  }
}
