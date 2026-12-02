import { HttpException, HttpStatus, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import { COINS, COIN_IDS } from './coins.js';
import { CoinSearch, type CoinSummary } from './search.js';

/** Coins are seldom added: once a day is enough (and free). */
const LIST_MAX_AGE_MS = 24 * 3_600_000;
const DAY_MS = 24 * 3_600_000;
const MAX_RESULTS = 12;
const MAX_TEXT_LENGTH = 40;

/** All of CoinMarketCap's coins: finds them, and says which ones may be asked for. */
@Injectable()
export class CoinsService {
  private readonly list: KeptValue<CoinSearch>;
  /** Those searched for since `dayStart`: each costs credits once. */
  private readonly searched = new Set<number>();
  private dayStart = -Infinity;

  constructor(
    coinMarketCap: CoinMarketCapClient,
    @Inject(CONFIG) private readonly config: Config
  ) {
    this.list = new KeptValue('Coin list', LIST_MAX_AGE_MS, async () => {
      const coins = await coinMarketCap.allCoins();
      return new CoinSearch(coins.map(({ id, symbol, name, rank }) => ({ id, symbol, name, rank })));
    });
  }

  async find(text: string): Promise<CoinSummary[]> {
    return (await this.getList()).find(text.slice(0, MAX_TEXT_LENGTH), MAX_RESULTS);
  }

  /** The CoinMarketCap id of a coin: one of the game's boxes by its symbol, or any coin by its id. */
  async resolve(key: string): Promise<number> {
    const symbol = key.toUpperCase();
    if (Object.hasOwn(COINS, symbol)) return COINS[symbol];
    const id = /^\d{1,9}$/.test(key) ? Number(key) : 0;
    if (COIN_IDS.includes(id)) return id;
    if (id === 0 || !(await this.getList()).has(id)) throw new NotFoundException(`Unknown coin: ${symbol}.`);
    this.admit(id);
    return id;
  }

  /** So that players who search cannot spend the plan. */
  private admit(id: number) {
    if (Date.now() - this.dayStart >= DAY_MS) {
      this.dayStart = Date.now();
      this.searched.clear();
    }
    if (this.searched.has(id)) return;
    if (this.searched.size >= this.config.plan.searchedCoinsPerDay) {
      throw new HttpException('No other coin can be asked for today.', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.searched.add(id);
  }

  private async getList(): Promise<CoinSearch> {
    const list = await this.list.get();
    if (!list) throw new ServiceUnavailableException('The coins are not available now.');
    return list;
  }
}
