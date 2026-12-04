import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** CoinMarketCap's Fear and Greed index, as the game receives it. */
export interface FearGreed {
  /** From 0 (extreme fear) to 100 (extreme greed). */
  value: number;
  label: string;
}

@Injectable()
export class FearGreedService {
  private readonly index: KeptValue<FearGreed>;

  /** One credit each time: CoinMarketCap renews it every 15 minutes. */
  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    this.index = new KeptValue('Fear and Greed', plan.refresh['fear-greed'], async () => {
      const { value, value_classification } = await coinMarketCap.fearAndGreed();
      return { value, label: value_classification };
    });
  }

  async get(): Promise<FearGreed> {
    const index = await this.index.get();
    if (!index) throw new ServiceUnavailableException('The index is not available now.');
    return index;
  }
}
