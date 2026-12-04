import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_REFRESH, readConfig } from './config.js';

const ENV = {
  CMC_API_KEY: 'key',
  CMC_PLAN: 'basic',
  CMC_BASIC_REQUESTS_PER_MINUTE: '50',
  CMC_BASIC_CREDITS_PER_MONTH: '15000',
  CMC_BASIC_SEARCHED_COINS_PER_DAY: '80',
  CMC_BASIC_CHART_COINS: 'btc',
  CMC_BASIC_CHART_DAYS: '365',
  CMC_PRO_REQUESTS_PER_MINUTE: '1200',
  CMC_PRO_CREDITS_PER_MONTH: '5000000',
  CMC_PRO_REFRESH: 'prices=15s, market=5m, history=1h, candles=5m',
  CMC_PRO_STREAMED_COINS: 'btc,eth',
  CMC_PRO_SEARCHED_COINS_PER_DAY: '20000',
  CMC_PRO_CHART_COINS: 'ALL',
  CMC_PRO_CHART_DAYS: '6000',
  HOST: '127.0.0.1',
  PORT: '3090',
  CORS_ORIGINS: 'http://a, http://b',
};

test('CMC_PLAN chooses the limits', () => {
  const basic = {
    name: 'basic',
    requestsPerMinute: 50,
    creditsPerMonth: 15000,
    refresh: DEFAULT_REFRESH,
    streamedCoins: [],
    searchedCoinsPerDay: 80,
    chartCoins: ['BTC'],
    chartDays: 365,
  };
  const pro = {
    name: 'pro',
    requestsPerMinute: 1200,
    creditsPerMonth: 5000000,
    refresh: { ...DEFAULT_REFRESH, prices: 15_000, market: 300_000, history: 3_600_000, candles: 300_000 },
    streamedCoins: ['BTC', 'ETH'],
    searchedCoinsPerDay: 20000,
    chartCoins: ['ALL'],
    chartDays: 6000,
  };
  assert.deepEqual(readConfig(ENV).plan, basic);
  assert.deepEqual(readConfig({ ...ENV, CMC_PLAN: 'Pro' }).plan, pro);
  assert.deepEqual(readConfig(ENV).corsOrigins, ['http://a', 'http://b']);
});

test('a missing or wrong variable is named', () => {
  assert.throws(() => readConfig({ ...ENV, CMC_API_KEY: ' ' }), /CMC_API_KEY/);
  assert.throws(() => readConfig({ ...ENV, CMC_PLAN: 'startup' }), /CMC_STARTUP_REQUESTS_PER_MINUTE/);
  assert.throws(() => readConfig({ ...ENV, CMC_BASIC_CREDITS_PER_MONTH: 'many' }), /CMC_BASIC_CREDITS_PER_MONTH/);
});

test('a wrong time to renew is named, with what it should be', () => {
  assert.throws(() => readConfig({ ...ENV, CMC_BASIC_REFRESH: 'prices=15' }), /CMC_BASIC_REFRESH: "prices=15"/);
  assert.throws(() => readConfig({ ...ENV, CMC_BASIC_REFRESH: 'weather=5m' }), /should be one of prices, market/);
  assert.throws(() => readConfig({ ...ENV, CMC_BASIC_REFRESH: 'prices=0s' }), /CMC_BASIC_REFRESH/);
});
