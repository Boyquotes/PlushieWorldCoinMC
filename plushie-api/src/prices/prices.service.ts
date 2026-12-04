import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcQuotedCoin } from '../coinmarketcap/coinmarketcap.types.js';
import { COIN_IDS } from '../coins/coins.js';
import { CoinsService } from '../coins/coins.service.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import type { Price } from './price.js';
import { PriceStream } from './price-stream.js';

type FreshPrice = Omit<Price, 'stale'>;

/** A coin searched for is renewed with the others until nobody asked for it during this time. */
const WATCH_MS = 10 * 60_000;
/** In one request, for one credit. */
const MAX_COINS = 100;
/** A coin without any price is not asked for again during this time. */
const NO_PRICE_MS = 3_600_000;

@Injectable()
export class PricesService {
  /** By CoinMarketCap id. */
  private readonly prices: KeptValue<Map<number, FreshPrice>>;
  /** The coins searched for, and until when they are watched: those asked for last come last. */
  private readonly watched = new Map<number, number>();
  /** Coins without a price, and until when. */
  private readonly withoutPrice = new Map<number, number>();

  constructor(
    coinMarketCap: CoinMarketCapClient,
    private readonly coins: CoinsService,
    @Inject(CONFIG) config: Config,
    private readonly stream?: PriceStream
  ) {
    this.prices = new KeptValue('Prices', config.plan.refresh.prices, async () => {
      const ids = [...COIN_IDS, ...this.watchedIds()];
      const quoted = await coinMarketCap.latestQuotes(ids);
      const prices = quoted.map(toPrice).filter((price) => price !== null);
      const found = new Map(prices.map((price) => [price.id, price]));
      for (const id of ids) if (!found.has(id)) this.withoutPrice.set(id, Date.now() + NO_PRICE_MS);
      return found;
    });
  }

  /** `coin`: a symbol or an id (CoinsService). */
  async getPrice(coin: string): Promise<Price> {
    const id = await this.coins.resolve(coin);
    if ((this.withoutPrice.get(id) ?? 0) > Date.now()) throw new NotFoundException('This coin has no price.');
    const isBox = COIN_IDS.includes(id);
    if (!isBox) this.watch(id);
    let price = (await this.prices.get())?.get(id);
    // Not among those asked for last time.
    if (!price && !isBox) price = (await this.prices.renew(() => !this.isSettled(id)))?.get(id);
    if (!price) throw new ServiceUnavailableException('The price is not available now.');
    // Newer than the REST one, when the coin is streamed.
    const streamed = this.stream?.latest(id);
    if (streamed && streamed.time > Date.parse(price.updatedAt)) {
      const { usd, change24h, time } = streamed;
      return { ...price, usd, change24h: change24h ?? price.change24h, updatedAt: new Date(time).toISOString(), stale: false };
    }
    return { ...price, stale: this.prices.stale };
  }

  /** Whether the last renewal had that coin in it. */
  private isSettled(id: number): boolean {
    return this.prices.current?.has(id) === true || (this.withoutPrice.get(id) ?? 0) > Date.now();
  }

  private watch(id: number) {
    this.watched.delete(id);
    this.watched.set(id, Date.now() + WATCH_MS);
  }

  private watchedIds(): number[] {
    for (const [id, until] of this.watched) if (until <= Date.now()) this.watched.delete(id);
    return [...this.watched.keys()].slice(-(MAX_COINS - COIN_IDS.length));
  }
}

/** Null for a coin without a price in US dollars. */
function toPrice({ id, name, symbol, cmc_rank, quote }: CmcQuotedCoin): FreshPrice | null {
  const usd = quote.find((entry) => entry.symbol === 'USD');
  if (typeof usd?.price !== 'number') return null;
  return {
    id,
    symbol,
    name,
    rank: cmc_rank,
    usd: usd.price,
    change24h: usd.percent_change_24h,
    updatedAt: usd.last_updated,
  };
}
