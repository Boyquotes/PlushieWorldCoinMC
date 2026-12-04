import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { COINS, COIN_IDS } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config, type Refresh } from '../config/config.js';
import { PricesService } from '../prices/prices.service.js';
import { CHARTS, type Chart, type ChartList, type ChartPoint } from './chart.js';

/** In the plan's CHART_COINS: all the boxes' coins. */
const ALL_COINS = 'ALL';

@Injectable()
export class ChartsService {
  /** Those the plan allows, as it says in .env. */
  readonly list: ChartList;
  private readonly histories = new Map<string, KeptValue<ChartPoint[]>>();
  private readonly refresh: Refresh;

  constructor(
    private readonly coinMarketCap: CoinMarketCapClient,
    private readonly prices: PricesService,
    @Inject(CONFIG) { plan }: Config
  ) {
    this.refresh = plan.refresh;
    const symbols = plan.chartCoins;
    this.list = {
      coinIds: symbols.includes(ALL_COINS) ? COIN_IDS : symbols.map((symbol) => COINS[symbol]).filter(Boolean),
      periods: Object.keys(CHARTS).filter((period) => CHARTS[period].days <= plan.chartDays),
    };
  }

  async getChart(coinId: number, period: string): Promise<Chart> {
    if (!this.list.coinIds.includes(coinId) || !this.list.periods.includes(period)) {
      throw new NotFoundException('There is no such chart with this plan.');
    }
    const points = await this.history(coinId, period).get();
    if (!points) throw new ServiceUnavailableException('The chart is not available now.');
    const price = await this.prices.getPrice(String(coinId));
    const now = { time: Math.max(Date.parse(price.updatedAt), points.at(-1)?.time ?? 0), usd: price.usd };
    return { coinId, symbol: price.symbol, period, points: [...points, now] };
  }

  private history(coinId: number, period: string): KeptValue<ChartPoint[]> {
    const name = `Chart ${coinId} ${period}`;
    const { interval, count } = CHARTS[period];
    const maxAgeMs = this.refresh[`chart-${period}` as keyof Refresh] ?? this.refresh['chart-24h'];
    const kept =
      this.histories.get(name) ??
      new KeptValue(name, maxAgeMs, async () => {
        const quotes = await this.coinMarketCap.historicalQuotes(coinId, interval, count);
        return quotes
          .map(({ timestamp, quote }) => ({ time: Date.parse(timestamp), usd: quote.USD?.price ?? NaN }))
          .filter(({ time, usd }) => Number.isFinite(time) && Number.isFinite(usd));
      });
    this.histories.set(name, kept);
    return kept;
  }
}
