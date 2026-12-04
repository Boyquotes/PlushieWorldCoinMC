import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcCandle } from '../coinmarketcap/coinmarketcap.types.js';
import { COINS } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import { PricesService } from '../prices/prices.service.js';

/** Bitcoin's last two days, hour by hour: one credit each time. */
const COIN = 'BTC';
const INTERVAL = '1h';
const COUNT = 48;

/** A closed candle in US dollars. */
export interface Candle {
  /** When it opened, in milliseconds since 1970. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** A coin's last candles, as the game receives them. */
export interface Candles {
  symbol: string;
  interval: string;
  /** The oldest first. */
  candles: Candle[];
  /** The price of now, in the candle that is still open. */
  usd: number;
}

@Injectable()
export class CandlesService {
  private readonly kept: KeptValue<Candle[]> | null = null;

  constructor(
    coinMarketCap: CoinMarketCapClient,
    private readonly prices: PricesService,
    @Inject(CONFIG) { plan }: Config
  ) {
    const maxAge = plan.refresh.candles;
    if (!maxAge) return;
    this.kept = new KeptValue('Candles', maxAge, async () => {
      const candles = (await coinMarketCap.candles(COINS[COIN], INTERVAL, COUNT)).map(toCandle).filter((candle) => candle !== null);
      if (candles.length === 0) throw new Error('No candle in the answer');
      return candles;
    });
  }

  async get(): Promise<Candles> {
    if (!this.kept) throw new NotFoundException('The candles are not in this plan.');
    const candles = await this.kept.get();
    if (!candles) throw new ServiceUnavailableException('The candles are not available now.');
    const price = await this.prices.getPrice(COIN);
    return { symbol: COIN, interval: INTERVAL, candles, usd: price.usd };
  }
}

/** Null if one of its figures is missing. */
export function toCandle([open, high, low, close, , , start]: CmcCandle): Candle | null {
  const candle = { time: Date.parse(start), open, high, low, close };
  return Object.values(candle).every(Number.isFinite) ? candle : null;
}
