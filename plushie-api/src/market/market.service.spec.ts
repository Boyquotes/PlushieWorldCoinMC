import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Logger } from '@nestjs/common';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { MarketService } from './market.service.js';

/** The basic plan's times. */
const CONFIG = { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config;

const serviceWith = (globalMetrics: () => Promise<unknown>) =>
  new MarketService({ globalMetrics } as unknown as CoinMarketCapClient, CONFIG);
const answer = (change: unknown) => ({ quote: { USD: { total_market_cap_yesterday_percentage_change: change } } });

test('the market is asked for once for all the players', async () => {
  let asked = 0;
  const service = serviceWith(async () => {
    asked++;
    return answer(-0.89);
  });
  assert.deepEqual(await service.get(), { change24h: -0.89 });
  await service.get();
  assert.equal(asked, 1);
});

test('without any change yet, says it is not available', async () => {
  Logger.overrideLogger(false);
  await assert.rejects(serviceWith(() => Promise.reject(new Error('down'))).get(), { status: 503 });
  await assert.rejects(serviceWith(async () => answer(null)).get(), { status: 503 });
});
