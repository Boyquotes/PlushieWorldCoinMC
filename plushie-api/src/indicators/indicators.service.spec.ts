import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Logger } from '@nestjs/common';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { FearGreedService } from '../fear-greed/fear-greed.service.js';
import { ListingsService } from '../listings/listings.service.js';
import { MarketService } from '../market/market.service.js';
import { IndicatorsService } from './indicators.service.js';

/** The basic plan's times. */
const CONFIG = { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config;

const DAY = '2026-12-01T00:00:00.000Z';
const exchange = (rank: number, open_interest: number) => ({ rank, quotes: [{ convert_symbol: 'USD', open_interest }] });

const listing = (id: number, market_cap: number | null, percent_change_1h: number | null) => ({
  id,
  quote: [{ symbol: 'USD', market_cap, percent_change_1h }],
});

const CONSTITUENTS = [
  { id: 1027, symbol: 'ETH', name: 'Ethereum', weight: 13 },
  { id: 1, symbol: 'BTC', name: 'Bitcoin', weight: 69 },
];

const ANSWERS = {
  globalMetrics: async () => ({
    active_cryptocurrencies: 7000,
    active_exchanges: 900,
    total_crypto_dex_currencies: 60_000_000,
    btc_dominance: 60,
    eth_dominance: 10,
    btc_dominance_yesterday: 50,
    eth_dominance_yesterday: 10,
    quote: {
      USD: {
        total_market_cap: 1000,
        total_market_cap_yesterday: 2000,
        total_market_cap_yesterday_percentage_change: -50,
        total_volume_24h: 80,
        total_volume_24h_yesterday_percentage_change: 25,
        stablecoin_market_cap: 260,
        stablecoin_volume_24h: 70,
        altcoin_market_cap: 400,
        altcoin_volume_24h: 30,
      },
    },
  }),
  dailyGlobalMetrics: async () => [
    { timestamp: DAY, btc_dominance: 50, eth_dominance: 20, quote: { USD: { total_market_cap: 3000, total_volume_24h: 60, altcoin_market_cap: 1500 } } },
  ],
  fearAndGreed: async () => ({ value: 8, value_classification: 'Extreme fear' }),
  // The newest first.
  dailyFearAndGreed: async () => [
    { timestamp: '1796169600', value: 10 },
    { timestamp: '1796083200', value: 12 },
  ],
  altcoinSeason: async () => ({ altcoin_index: 80 }),
  dailyAltcoinSeason: async () => [{ timestamp: DAY, altcoin_index: 70 }],
  cmc20: async () => ({ value: 112, value_24h_percentage_change: -7, constituents: CONSTITUENTS }),
  dailyCmc20: async () => [{ update_time: DAY, value: 120 }],
  derivativesExchanges: async () => [exchange(1, 30), exchange(10, 5), exchange(93, 1000)],
  // Worth 120, 50, and 30 an hour ago.
  listings: async () => [
    listing(1, 90, -25),
    listing(1027, 60, 20),
    listing(5426, 30, 0),
    listing(52, null, 5),
  ],
};

function createService(changes: Partial<Record<keyof typeof ANSWERS, () => Promise<unknown>>> = {}) {
  const asked: string[] = [];
  const entries = Object.entries({ ...ANSWERS, ...changes }).map(([name, answer]) => [
    name,
    () => {
      asked.push(name);
      return answer();
    },
  ]);
  const client = Object.fromEntries(entries) as CoinMarketCapClient;
  const service = new IndicatorsService(
    client,
    new MarketService(client, CONFIG),
    new FearGreedService(client, CONFIG),
    new ListingsService(client, CONFIG),
    CONFIG
  );
  return { service, asked };
}

const byId = async (service: IndicatorsService) =>
  Object.fromEntries((await service.getAll()).map((indicator) => [indicator.id, indicator]));

test('the totals are without Bitcoin, then without Ethereum too, now and before', async () => {
  const { total, total2, total3, 'btc-dominance': dominance } = await byId(createService().service);
  assert.deepEqual([total, total2, total3].map(({ value }) => Math.round(value)), [1000, 400, 300]);
  assert.deepEqual([total, total2, total3].map(({ points }) => Math.round(points[0].value)), [3000, 1500, 900]);
  assert.deepEqual([total, total2, total3].map(({ change24h }) => Math.round(change24h!)), [-50, -60, -62]);
  assert.equal(total.points.at(-1)?.value, 1000);
  assert.equal(dominance.change24h, 10);
});

test('the totals changed over the last hour as the sum of their coins, without Bitcoin, then without Ethereum too', async () => {
  const { total, total2, total3, 'btc-dominance': dominance } = await byId(createService().service);
  // 180 now, 200 before; 90, 80; 30, 30.
  assert.deepEqual([total, total2, total3].map(({ change1h }) => Math.round(change1h! * 100) / 100), [-10, 12.5, 0]);
  assert.equal(dominance.change1h, null);
  const { total: alone } = await byId(createService({ listings: async () => { throw new Error('down'); } }).service);
  assert.equal(alone.change1h, null);
});

test('the curves go from the oldest day to now, once for each day', async () => {
  const { 'fear-and-greed': fear, cmc20, 'altcoin-season': season } = await byId(createService().service);
  assert.deepEqual(fear.points.map(({ value }) => value), [12, 10, 8]);
  // Asked for in three times: the same day came in each.
  assert.deepEqual(cmc20.points.map(({ value }) => value), [120, 112]);
  assert.equal(season.note, 'Altcoin season');
});

test('open interest is that of the best ranked exchanges, without a curve', async () => {
  const { 'open-interest': interest } = await byId(createService().service);
  assert.deepEqual([interest.value, interest.points], [35, []]);
});

test('the rest of the market is there too: what is not in the answer is left out', async () => {
  const all = await byId(createService().service);
  const { 'eth-dominance': dominance, 'total-volume': volume, stablecoins, altcoins, cryptos, 'dex-tokens': tokens } = all;
  assert.deepEqual([dominance.value, dominance.points[0].value], [10, 20]);
  assert.deepEqual([volume.value, volume.change24h, volume.points.map(({ value }) => value)], [80, 25, [60, 80]]);
  assert.deepEqual([stablecoins.value, stablecoins.volume24h, stablecoins.points], [260, 70, []]);
  assert.deepEqual(altcoins.points.map(({ value }) => value), [1500, 400]);
  assert.deepEqual([cryptos.unit, cryptos.value, tokens.value], ['count', 7000, 60_000_000]);
  assert.equal('defi' in all, false);
});

test("the index's coins come with their weights, the heaviest first", async () => {
  const weights = await createService().service.getCmc20Weights();
  assert.deepEqual(weights, [{ symbol: 'BTC', name: 'Bitcoin', percent: 69 }, { symbol: 'ETH', name: 'Ethereum', percent: 13 }]);
  const empty = createService({ cmc20: async () => ({ value: 1, value_24h_percentage_change: 0, constituents: [] }) });
  await assert.rejects(empty.service.getCmc20Weights());
});

test('all is asked for once for all the players', async () => {
  const { service, asked } = createService();
  await Promise.all([service.getAll(), service.getAll()]);
  const count = asked.length;
  await service.getAll();
  assert.equal(asked.length, count);
  assert.equal(asked.filter((name) => name === 'globalMetrics').length, 1);
});

test('what is not available hides nothing else', async () => {
  Logger.overrideLogger(false);
  const down = () => Promise.reject(new Error('down'));
  const { service } = createService({ globalMetrics: down, fearAndGreed: down, dailyCmc20: down, derivativesExchanges: down });
  const indicators = await service.getAll();
  assert.deepEqual(indicators.map(({ id }) => id), ['cmc20', 'altcoin-season']);
  assert.deepEqual(indicators[0].points, []);
});
