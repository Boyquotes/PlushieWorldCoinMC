import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { KeptValue } from '../common/kept-value.js';

/** It moves slowly: one credit an hour at most. */
const MAX_AGE_MS = 3_600_000;

/** CoinMarketCap's Fear and Greed index, as the game receives it. */
export interface FearGreed {
  /** From 0 (extreme fear) to 100 (extreme greed). */
  value: number;
  label: string;
}

@Injectable()
export class FearGreedService {
  private readonly index: KeptValue<FearGreed>;

  constructor(coinMarketCap: CoinMarketCapClient) {
    this.index = new KeptValue('Fear and Greed', MAX_AGE_MS, async () => {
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
