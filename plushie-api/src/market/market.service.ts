import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcGlobalMetrics } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** The whole crypto market, as the game receives it. */
export interface Market {
  /** How its total value changed over 24 hours, in percent. */
  change24h: number;
}

@Injectable()
export class MarketService {
  private readonly kept: KeptValue<CmcGlobalMetrics>;

  /** One credit each time. */
  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    this.kept = new KeptValue('The market', plan.refresh.market, async () => {
      const metrics = await coinMarketCap.globalMetrics();
      if (!Number.isFinite(changeOf(metrics))) throw new Error('No 24 h change in the answer');
      return metrics;
    });
  }

  async get(): Promise<Market> {
    const metrics = await this.metrics();
    if (!metrics) throw new ServiceUnavailableException('The market is not available now.');
    return { change24h: changeOf(metrics) };
  }

  /** All its figures, as CoinMarketCap gives them, for the rest of this API: null if there are none. */
  metrics(): Promise<CmcGlobalMetrics | null> {
    return this.kept.get();
  }
}

const changeOf = ({ quote }: CmcGlobalMetrics) => quote.USD.total_market_cap_yesterday_percentage_change;
