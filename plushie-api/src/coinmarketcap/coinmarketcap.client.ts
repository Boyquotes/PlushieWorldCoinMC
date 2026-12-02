import { Inject, Injectable, Logger } from '@nestjs/common';
import { CONFIG, type Config } from '../config/config.js';
import type { CmcCoinInfo, CmcFearGreed, CmcKeyInfo, CmcListedCoin, CmcPastQuote, CmcQuotedCoin, CmcResponse } from './coinmarketcap.types.js';
import { PlanBudget } from './plan-budget.js';

const OFFICIAL_API = 'https://pro-api.coinmarketcap.com';
/** Where CoinMarketCap's logos are, and the sizes in their addresses: the one it gives, and the largest there is. */
const LOGOS_HOST = 's2.coinmarketcap.com';
const GIVEN_LOGO_SIZE = '/64x64/';
const LARGE_LOGO_SIZE = '/200x200/';
/** The most coins of the list in one answer, and the most answers asked for. */
const LIST_PAGE = 5000;
const MAX_LIST_PAGES = 5;
const TIMEOUT_MS = 10_000;
/** The key may serve other programs too: what they spent is asked for this often (it costs no credit). */
const USAGE_SYNC_MS = 3_600_000;

/** CoinMarketCap's official API, within the plan's limits. Nothing else in this project talks to it. */
@Injectable()
export class CoinMarketCapClient {
  readonly budget: PlanBudget;
  private readonly logger = new Logger(CoinMarketCapClient.name);
  private lastUsageSync = -Infinity;

  constructor(@Inject(CONFIG) private readonly config: Config) {
    this.budget = new PlanBudget(config.plan);
  }

  /** The latest prices in US dollars: one credit for up to 100 coins. */
  latestQuotes(ids: readonly number[]): Promise<CmcQuotedCoin[]> {
    return this.getWithCredits('/v3/cryptocurrency/quotes/latest', { id: ids.join(','), convert: 'USD' });
  }

  /** Every active coin, the best ranked first: free. */
  async allCoins(): Promise<CmcListedCoin[]> {
    const coins: CmcListedCoin[] = [];
    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const part = await this.get<CmcListedCoin[]>('/v1/cryptocurrency/map', {
        listing_status: 'active',
        sort: 'cmc_rank',
        start: String(page * LIST_PAGE + 1),
        limit: String(LIST_PAGE),
        aux: '',
      });
      coins.push(...part);
      if (part.length < LIST_PAGE) break;
    }
    return coins;
  }

  /** The coins' pages and logos: one credit for up to 100 coins. */
  async coinInfos(ids: readonly number[]): Promise<CmcCoinInfo[]> {
    const params = { id: ids.join(','), aux: 'urls,logo' };
    return Object.values(await this.getWithCredits<Record<string, CmcCoinInfo>>('/v2/cryptocurrency/info', params));
  }

  /** A coin's last prices in US dollars, the oldest first: one credit for each 100. */
  async historicalQuotes(id: number, interval: string, count: number): Promise<CmcPastQuote[]> {
    const params = { id: String(id), interval, count: String(count), convert: 'USD' };
    const path = '/v3/cryptocurrency/quotes/historical';
    const coins = await this.getWithCredits<Record<string, { quotes: CmcPastQuote[] }>>(path, params);
    return coins[id]?.quotes ?? [];
  }

  /** The Fear and Greed index: one credit. */
  fearAndGreed(): Promise<CmcFearGreed> {
    return this.getWithCredits('/v3/fear-and-greed/latest', {});
  }

  /** A logo's PNG image, from the address in the coin's info: a plain file, free and asked for without the key. */
  async logo(address: string): Promise<Buffer> {
    const url = new URL(address.replace(GIVEN_LOGO_SIZE, LARGE_LOGO_SIZE));
    if (url.protocol !== 'https:' || url.hostname !== LOGOS_HOST) throw new Error(`Not a logo's address: ${url}`);
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok || response.headers.get('Content-Type') !== 'image/png') {
      throw new Error(`No image at ${url} (${response.status})`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  private async getWithCredits<T>(path: string, params: Record<string, string>): Promise<T> {
    await this.syncUsage();
    this.budget.requireCredits();
    return this.get<T>(path, params);
  }

  /** Never throws: without the real usage, this API's own count is used. */
  private async syncUsage() {
    if (Date.now() - this.lastUsageSync < USAGE_SYNC_MS) return;
    this.lastUsageSync = Date.now();
    try {
      const { plan, usage } = await this.get<CmcKeyInfo>('/v1/key/info');
      this.budget.setCreditsUsed(usage.current_month.credits_used);
      this.warnIfPlanDiffers(plan);
    } catch (error) {
      this.logger.warn(`The key's usage could not be read: ${(error as Error).message}`);
    }
  }

  private warnIfPlanDiffers(actual: CmcKeyInfo['plan']) {
    const { name, requestsPerMinute, creditsPerMonth } = this.config.plan;
    if (actual.rate_limit_minute === requestsPerMinute && actual.credit_limit_monthly === creditsPerMonth) return;
    this.logger.warn(
      `The key allows ${actual.rate_limit_minute} requests a minute and ${actual.credit_limit_monthly} credits a month, ` +
        `but the "${name}" plan in .env says ${requestsPerMinute} and ${creditsPerMonth}.`
    );
  }

  private async get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    this.budget.takeRequest();
    const url = new URL(path, OFFICIAL_API);
    url.search = new URLSearchParams(params).toString();
    const response = await fetch(url, {
      headers: { 'X-CMC_PRO_API_KEY': this.config.apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as CmcResponse<T> | null;
    this.budget.spendCredits(body?.status?.credit_count ?? 0);
    if (!response.ok || !body || Number(body.status.error_code) !== 0) {
      throw new Error(`CoinMarketCap answered ${response.status}: ${body?.status?.error_message ?? 'no message'}`);
    }
    return body.data;
  }
}
