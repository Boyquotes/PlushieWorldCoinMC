import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcDerivativesExchange, CmcPastGlobalMetrics, CmcPastIndex } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import { FearGreedService } from '../fear-greed/fear-greed.service.js';
import { ListingsService } from '../listings/listings.service.js';
import { MarketService } from '../market/market.service.js';
import type { Indicator, IndicatorPoint, Weight } from './indicator.js';
import { changePercent, hourChanges, momentNow, momentYesterday, pastMoment, total2, total3, type MarketMoment } from './totals.js';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const DAYS = 30;
/** The most CoinMarketCap gives of the CMC20 index in one answer. */
const CMC20_PAGE_DAYS = 10;
/** Open interest is the sum over this many exchanges: those far down the ranking say figures they cannot have. */
const BEST_EXCHANGES = 10;
/** CoinMarketCap's rule: altcoin season above the first, Bitcoin season below the second. */
const ALTCOIN_SEASON = 75;
const BITCOIN_SEASON = 25;

/** The figures of the whole market, all from CoinMarketCap: one that is not available hides none of the others. */
@Injectable()
export class IndicatorsService {
  private readonly cmc20;
  private readonly altcoinSeason;
  private readonly openInterest;
  private readonly pastMarket;
  private readonly pastCmc20;
  private readonly pastAltcoinSeason;
  private readonly pastFearGreed;

  constructor(
    private readonly coinMarketCap: CoinMarketCapClient,
    private readonly market: MarketService,
    private readonly fearGreed: FearGreedService,
    private readonly listings: ListingsService,
    @Inject(CONFIG) { plan }: Config
  ) {
    const { refresh } = plan;
    this.cmc20 = new KeptValue('CMC20', refresh.cmc20, () => coinMarketCap.cmc20());
    this.altcoinSeason = new KeptValue('Altcoin season', refresh['altcoin-season'], () => coinMarketCap.altcoinSeason());
    this.openInterest = new KeptValue('Open interest', refresh['open-interest'], async () =>
      sumOpenInterest(await coinMarketCap.derivativesExchanges())
    );
    this.pastMarket = new KeptValue('Past market', refresh.history, () => coinMarketCap.dailyGlobalMetrics(DAYS));
    this.pastCmc20 = new KeptValue('Past CMC20', refresh.history, () => this.loadPastCmc20());
    this.pastAltcoinSeason = new KeptValue('Past altcoin season', refresh.history, async () =>
      (await coinMarketCap.dailyAltcoinSeason('30d')).map(({ timestamp, altcoin_index }) => ({
        time: Date.parse(timestamp),
        value: altcoin_index,
      }))
    );
    this.pastFearGreed = new KeptValue('Past Fear and Greed', refresh.history, async () =>
      (await coinMarketCap.dailyFearAndGreed(DAYS)).map(({ timestamp, value }) => ({
        time: Number(timestamp) * 1000,
        value,
      }))
    );
  }

  async getAll(): Promise<Indicator[]> {
    const groups = await Promise.all([
      this.marketIndicators(),
      this.globalIndicators(),
      this.cmc20Indicator(),
      this.altcoinSeasonIndicator(),
      this.fearGreedIndicator(),
      this.openInterestIndicator(),
    ]);
    return groups.flat().filter(({ value }) => Number.isFinite(value));
  }

  async getCmc20Weights(): Promise<Weight[]> {
    const constituents = (await this.cmc20.get())?.constituents ?? [];
    if (constituents.length === 0) throw new ServiceUnavailableException('The index is not available now.');
    return constituents
      .map(({ symbol, name, weight }) => ({ symbol, name, percent: weight }))
      .sort((a, b) => b.percent - a.percent);
  }

  /** The totals, and Bitcoin's part. */
  private async marketIndicators(): Promise<Indicator[]> {
    const [metrics, past, listings] = await Promise.all([this.market.metrics(), this.pastMarket.get(), this.listings.get()]);
    if (!metrics) return [];
    const lastHour = listings ? hourChanges(listings) : null;
    const now = momentNow(metrics);
    const yesterday = momentYesterday(metrics);
    const pointsOf = (valueOf: (moment: MarketMoment) => number) => {
      const days = (past ?? []).map((day) => ({ time: Date.parse(day.timestamp), value: valueOf(pastMoment(day)) }));
      return endingNow(days, valueOf(now));
    };
    const total = (id: 'total' | 'total2' | 'total3', name: string, note: string, valueOf: (moment: MarketMoment) => number): Indicator => ({
      id,
      name,
      unit: 'usd',
      value: valueOf(now),
      change24h: finiteOrNull(changePercent(valueOf(yesterday), valueOf(now))),
      change1h: lastHour ? finiteOrNull(lastHour[id]) : null,
      volume24h: null,
      note,
      points: pointsOf(valueOf),
    });
    return [
      total('total', 'Market Cap (TOTAL)', 'All the cryptos', (moment) => moment.total),
      total('total2', 'TOTAL2', 'Without BTC', total2),
      total('total3', 'TOTAL3', 'Without BTC and ETH', total3),
      {
        id: 'btc-dominance',
        name: 'BTC Dominance',
        unit: 'percent',
        value: now.btcDominance,
        change24h: finiteOrNull(now.btcDominance - yesterday.btcDominance),
        change1h: null,
        volume24h: null,
        note: "Bitcoin's part of the market",
        points: pointsOf((moment) => moment.btcDominance),
      },
      {
        id: 'eth-dominance',
        name: 'ETH Dominance',
        unit: 'percent',
        value: now.ethDominance,
        change24h: finiteOrNull(now.ethDominance - yesterday.ethDominance),
        change1h: null,
        volume24h: null,
        note: null,
        points: pointsOf((moment) => moment.ethDominance),
      },
    ];
  }

  /** What is traded, the parts of the market, and how many coins and exchanges there are. */
  private async globalIndicators(): Promise<Indicator[]> {
    const [metrics, past] = await Promise.all([this.market.metrics(), this.pastMarket.get()]);
    if (!metrics) return [];
    const usd = metrics.quote.USD;
    const pointsOf = (valueOf: (day: CmcPastGlobalMetrics) => number, value: number) =>
      endingNow((past ?? []).map((day) => ({ time: Date.parse(day.timestamp), value: valueOf(day) })), value);
    const figure = (id: string, name: string, value: number, more: Partial<Indicator> = {}): Indicator => ({
      id,
      name,
      unit: 'usd',
      value,
      change24h: null,
      change1h: null,
      volume24h: null,
      note: null,
      points: [],
      ...more,
    });
    return [
      figure('total-volume', 'Total Volume', usd.total_volume_24h, {
        change24h: finiteOrNull(usd.total_volume_24h_yesterday_percentage_change),
        points: pointsOf(({ quote }) => quote.USD.total_volume_24h, usd.total_volume_24h),
      }),
      figure('stablecoins', 'Stablecoins', usd.stablecoin_market_cap, { volume24h: finiteOrNull(usd.stablecoin_volume_24h) }),
      figure('defi', 'DeFi', usd.defi_market_cap, { volume24h: finiteOrNull(usd.defi_volume_24h) }),
      figure('altcoins', 'Altcoins', usd.altcoin_market_cap, {
        volume24h: finiteOrNull(usd.altcoin_volume_24h),
        points: pointsOf(({ quote }) => quote.USD.altcoin_market_cap, usd.altcoin_market_cap),
      }),
      figure('derivatives', 'Derivatives', usd.derivatives_volume_24h, {
        change24h: finiteOrNull(usd.derivatives_24h_percentage_change),
      }),
      figure('cryptos', 'Cryptos', metrics.active_cryptocurrencies, { unit: 'count' }),
      figure('exchanges', 'Exchanges', metrics.active_exchanges, { unit: 'count' }),
      figure('dex-tokens', 'DEX Tokens', metrics.total_crypto_dex_currencies, { unit: 'count' }),
    ];
  }

  private async cmc20Indicator(): Promise<Indicator[]> {
    const [index, past] = await Promise.all([this.cmc20.get(), this.pastCmc20.get()]);
    if (!index) return [];
    const { value, value_24h_percentage_change } = index;
    return [
      {
        id: 'cmc20',
        name: 'CoinMarketCap 20 Index',
        unit: 'usd',
        value,
        change24h: finiteOrNull(value_24h_percentage_change),
        change1h: null,
        volume24h: null,
        note: null,
        points: endingNow(past, value),
      },
    ];
  }

  private async altcoinSeasonIndicator(): Promise<Indicator[]> {
    const [season, past] = await Promise.all([this.altcoinSeason.get(), this.pastAltcoinSeason.get()]);
    if (!season) return [];
    const value = season.altcoin_index;
    return [
      {
        id: 'altcoin-season',
        name: 'Altcoin Season',
        unit: 'index',
        value,
        change24h: null,
        change1h: null,
        volume24h: null,
        note: seasonOf(value),
        points: endingNow(past, value),
      },
    ];
  }

  private async fearGreedIndicator(): Promise<Indicator[]> {
    const [index, past] = await Promise.all([this.fearGreed.get().catch(() => null), this.pastFearGreed.get()]);
    if (!index) return [];
    return [
      {
        id: 'fear-and-greed',
        name: 'Fear and Greed',
        unit: 'index',
        value: index.value,
        change24h: null,
        change1h: null,
        volume24h: null,
        note: index.label,
        points: endingNow(past, index.value),
      },
    ];
  }

  private async openInterestIndicator(): Promise<Indicator[]> {
    const value = await this.openInterest.get();
    if (value === null) return [];
    return [
      {
        id: 'open-interest',
        name: 'Open Interest',
        unit: 'usd',
        value,
        change24h: null,
        change1h: null,
        volume24h: null,
        note: `Top ${BEST_EXCHANGES} derivatives exchanges`,
        points: [],
      },
    ];
  }

  private async loadPastCmc20(): Promise<IndicatorPoint[]> {
    const now = Date.now();
    const pages: CmcPastIndex[][] = [];
    for (let days = 0; days < DAYS; days += CMC20_PAGE_DAYS) {
      pages.push(await this.coinMarketCap.dailyCmc20(CMC20_PAGE_DAYS, new Date(now - days * DAY_MS)));
    }
    return pages.flat().map(({ update_time, value }) => ({ time: Date.parse(update_time), value }));
  }
}

/** The valid points, the oldest first and one for each moment, then the value of now; none without any history. */
function endingNow(history: readonly IndicatorPoint[] | null, value: number): IndicatorPoint[] {
  const valid = (history ?? []).filter((point) => Number.isFinite(point.time) && Number.isFinite(point.value));
  if (valid.length === 0) return [];
  const byTime = new Map(valid.map((point) => [point.time, point]));
  const points = [...byTime.values()].sort((a, b) => a.time - b.time);
  return [...points, { time: Date.now(), value }];
}

function sumOpenInterest(exchanges: readonly CmcDerivativesExchange[]): number {
  const best = exchanges.filter(({ rank }) => rank <= BEST_EXCHANGES);
  if (best.length === 0) throw new Error('No ranked exchange in the answer');
  const interestOf = ({ quotes }: CmcDerivativesExchange) =>
    Number(quotes.find(({ convert_symbol }) => convert_symbol === 'USD')?.open_interest ?? 0);
  return best.reduce((sum, exchange) => sum + interestOf(exchange), 0);
}

function seasonOf(index: number): string {
  if (index > ALTCOIN_SEASON) return 'Altcoin season';
  return index < BITCOIN_SEASON ? 'Bitcoin season' : 'Between the two seasons';
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}
