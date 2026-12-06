import { Inject, Injectable, Logger } from '@nestjs/common';
import { CONFIG, type Config } from '../config/config.js';
import type {
  CmcAltcoinSeason,
  CmcCandle,
  CmcCategory,
  CmcCoinInfo,
  CmcDerivativesExchange,
  CmcDexToken,
  CmcFearGreed,
  CmcGlobalMetrics,
  CmcIndex,
  CmcKeyInfo,
  CmcLiquidatedExchange,
  CmcListedCoin,
  CmcListing,
  CmcPastAltcoinSeason,
  CmcPastFearGreed,
  CmcPastGlobalMetrics,
  CmcPastIndex,
  CmcPastQuote,
  CmcQuotedCoin,
  CmcResponse,
  CmcRwaAsset,
  CmcRwaListResponse,
  CmcTrendingCoin,
} from './coinmarketcap.types.js';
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
  /** The last one, shared by all those who need it. */
  private usageSync: Promise<void> = Promise.resolve();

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

  /** The whole market's figures: one credit. */
  globalMetrics(): Promise<CmcGlobalMetrics> {
    return this.getWithCredits('/v1/global-metrics/quotes/latest', { convert: 'USD' });
  }

  /** The whole market's figures of each of the last days, the oldest first: one credit for up to 100 days. */
  async dailyGlobalMetrics(days: number): Promise<CmcPastGlobalMetrics[]> {
    const aux = 'btc_dominance,eth_dominance,total_volume_24h,altcoin_market_cap';
    const params = { interval: 'daily', count: String(days), convert: 'USD', aux };
    const path = '/v1/global-metrics/quotes/historical';
    return (await this.getWithCredits<{ quotes: CmcPastGlobalMetrics[] }>(path, params)).quotes;
  }

  /** The Fear and Greed index of each of the last days, the newest first: one credit for up to 500 days. */
  dailyFearAndGreed(days: number): Promise<CmcPastFearGreed[]> {
    return this.getWithCredits('/v3/fear-and-greed/historical', { limit: String(days) });
  }

  /** The Altcoin Season index: one credit. */
  altcoinSeason(): Promise<CmcAltcoinSeason> {
    return this.getWithCredits('/v1/altcoin-season-index/latest', {});
  }

  /** The Altcoin Season index of each day, the oldest first: one credit. */
  async dailyAltcoinSeason(timeframe: '7d' | '30d' | '90d'): Promise<CmcPastAltcoinSeason[]> {
    const path = '/v1/altcoin-season-index/historical';
    return (await this.getWithCredits<{ points: CmcPastAltcoinSeason[] }>(path, { timeframe })).points;
  }

  /** The CoinMarketCap 20 index: one credit. */
  cmc20(): Promise<CmcIndex> {
    return this.getWithCredits('/v3/index/cmc20-latest', {});
  }

  /** The CoinMarketCap 20 index of the last days before `end`, the oldest first: one credit, for 10 days at most. */
  dailyCmc20(days: number, end: Date): Promise<CmcPastIndex[]> {
    const params = { interval: 'daily', count: String(days), time_end: end.toISOString() };
    return this.getWithCredits('/v3/index/cmc20-historical', params);
  }

  /** The exchanges of derivatives: one credit for each 250, and there are fewer. */
  async derivativesExchanges(): Promise<CmcDerivativesExchange[]> {
    const params = { limit: '250', convert: 'USD' };
    const path = '/v5/exchange/derivatives/list';
    return (await this.getWithCredits<{ exchanges: CmcDerivativesExchange[] }>(path, params)).exchanges;
  }

  /** What was liquidated on each exchange of derivatives: one credit for each 250, and there are far fewer. */
  async liquidations(): Promise<CmcLiquidatedExchange[]> {
    const path = '/v5/derivatives/liquidations/exchange/list/latest';
    const params = { limit: '250', convert: 'USD' };
    return (await this.getWithCredits<{ exchanges: CmcLiquidatedExchange[] }>(path, params)).exchanges;
  }

  /** The coins ranked best, and their tags: one credit for each 250. */
  listings(count: number): Promise<CmcListing[]> {
    const params = { limit: String(count), convert: 'USD', aux: 'tags' };
    return this.getWithCredits('/v3/cryptocurrency/listings/latest', params);
  }

  /** All the categories, without their coins: a few credits at most. */
  categories(): Promise<CmcCategory[]> {
    return this.getWithCredits('/v1/cryptocurrency/categories', { limit: '5000' });
  }

  /** The coins most searched for on CoinMarketCap over 24 hours, the first first: one credit for up to 250. */
  trending(count: number): Promise<CmcTrendingCoin[]> {
    const params = { limit: String(count), time_period: '24h', convert: 'USD' };
    return this.getWithCredits('/v1/cryptocurrency/trending/latest', params);
  }

  /** The coins that rose the most over 24 hours (`desc`), or that fell the most (`asc`), roughly in order: one credit for up to 250. */
  gainersLosers(count: number, direction: 'asc' | 'desc'): Promise<CmcTrendingCoin[]> {
    const params = { limit: String(count), time_period: '24h', sort_dir: direction, convert: 'USD' };
    return this.getWithCredits('/v1/cryptocurrency/trending/gainers-losers', params);
  }

  /** The coins with the most page views on CoinMarketCap over 24 hours, the first first: one credit for up to 250. */
  mostVisited(count: number): Promise<CmcTrendingCoin[]> {
    const params = { limit: String(count), time_period: '24h', convert: 'USD' };
    return this.getWithCredits('/v1/cryptocurrency/trending/most-visited', params);
  }

  /** The coins most recently added to CoinMarketCap, the newest first: one credit for up to 250. */
  recentlyAdded(count: number): Promise<CmcTrendingCoin[]> {
    const params = { limit: String(count), convert: 'USD' };
    return this.getWithCredits('/v1/cryptocurrency/listings/new', params);
  }

  /** The tracked tokenized Real-World Assets, ranked by RWA rank: one credit for up to 250. */
  async rwaAssets(count: number): Promise<CmcRwaAsset[]> {
    const params = { limit: String(count), convert: 'USD' };
    const data = await this.getWithCredits<CmcRwaListResponse>('/v5/real-world-assets/assets/list', params);
    if (Array.isArray(data)) return data;
    return data.rwa_assets ?? data.assets ?? data.list ?? [];
  }

  /** A coin's last closed candles in US dollars, the oldest first: one credit for each 100. */
  candles(id: number, interval: string, count: number): Promise<CmcCandle[]> {
    const params = { id: String(id), interval, count: String(count) };
    return this.getWithCredits('/v5/cryptocurrency/ohlcv/historical', params);
  }

  /** DEX tokens, from one of CoinMarketCap's DEX lists (`tokens/trending/list`, `gainer-loser/list`): one credit. */
  async dexTokens(list: string, query: object): Promise<CmcDexToken[]> {
    const path = `/v1/dex/${list}`;
    return (await this.postWithCredits<{ leaderboardList?: CmcDexToken[] }>(path, query)).leaderboardList ?? [];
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

  private async postWithCredits<T>(path: string, body: object): Promise<T> {
    await this.syncUsage();
    this.budget.requireCredits();
    return this.request<T>(path, {}, body);
  }

  /** Reads what the key really spent, if that was long ago: free. */
  syncUsage(): Promise<void> {
    if (Date.now() - this.lastUsageSync >= USAGE_SYNC_MS) {
      this.lastUsageSync = Date.now();
      this.usageSync = this.readUsage();
    }
    return this.usageSync;
  }

  /** Never throws: without the real usage, this API's own count is used. */
  private async readUsage() {
    try {
      const { plan, usage } = await this.get<CmcKeyInfo>('/v1/key/info');
      this.budget.setCreditsUsed(usage.current_month.credits_used);
      this.budget.creditsResetAt = plan.credit_limit_monthly_reset_timestamp ?? null;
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

  private get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, params);
  }

  /** A GET, or a POST of `payload` in JSON. */
  private async request<T>(path: string, params: Record<string, string>, payload?: object): Promise<T> {
    this.budget.takeRequest();
    const url = new URL(path, OFFICIAL_API);
    url.search = new URLSearchParams(params).toString();
    const headers: Record<string, string> = { 'X-CMC_PRO_API_KEY': this.config.apiKey, Accept: 'application/json' };
    if (payload) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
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
