import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Logger } from '@nestjs/common';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { LiquidationsService } from './liquidations.service.js';

/** The basic plan's times. */
const CONFIG = { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config;

const exchange = (exchange_id: number, name: string, long: number, short: number) => {
  const figures = ['1h', '4h', '24h'].flatMap((period, index) => [
    [`long_liquidations_${period}`, long * (index + 1)],
    [`short_liquidations_${period}`, short * (index + 1)],
  ]);
  return { exchange_id, name, quotes: [{ symbol: 'USD', ...Object.fromEntries(figures) }] };
};
const createService = (liquidations: () => Promise<unknown>) =>
  new LiquidationsService({ liquidations } as unknown as CoinMarketCapClient, CONFIG);

test('DEXs are apart from CEXs, and the total is both', async () => {
  const exchanges = [exchange(270, 'Binance', 10, 5), exchange(8112, 'Hyperliquid', 4, 2), exchange(37, 'Bitfinex', 90, 0)];
  const { total, cex, dex } = await createService(async () => exchanges).get();
  assert.deepEqual([cex.exchanges, dex.exchanges], [['Bitfinex', 'Binance'], ['Hyperliquid']]);
  assert.deepEqual(cex.periods['1h'], { long: 100, short: 5 });
  assert.deepEqual(dex.periods['4h'], { long: 8, short: 4 });
  assert.deepEqual(total.periods['24h'], { long: 312, short: 21 });
});

test('they are asked for once for all, and an empty answer is not one', async () => {
  Logger.overrideLogger(false);
  let asked = 0;
  const service = createService(async () => {
    asked++;
    return [exchange(270, 'Binance', 1, 1)];
  });
  await Promise.all([service.get(), service.get()]);
  await service.get();
  assert.equal(asked, 1);
  await assert.rejects(createService(async () => []).get());
});
