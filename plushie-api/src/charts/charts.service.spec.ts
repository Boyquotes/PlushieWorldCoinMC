import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { COIN_IDS } from '../coins/coins.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import type { PricesService } from '../prices/prices.service.js';
import { ChartsService } from './charts.service.js';

const START = Date.parse('2026-12-01T00:00:00.000Z');
const NOW = '2026-12-02T00:00:00.000Z';

function createService(chartCoins: string[], chartDays: number) {
  const asked: string[] = [];
  const client = {
    historicalQuotes: async (id: number, interval: string, count: number) => {
      asked.push(`${id} ${interval} ${count}`);
      const quote = (price: number | null, minutes: number) => ({
        timestamp: new Date(START + minutes * 60_000).toISOString(),
        quote: { USD: { price } },
      });
      return [quote(100, 0), quote(null, 15), quote(120, 30)];
    },
  } as unknown as CoinMarketCapClient;
  const prices = { getPrice: async () => ({ symbol: 'BTC', usd: 130, updatedAt: NOW }) } as unknown as PricesService;
  const config = { plan: { chartCoins, chartDays, refresh: DEFAULT_REFRESH } } as unknown as Config;
  return { service: new ChartsService(client, prices, config), asked };
}

test('a chart ends with the price of now, and is asked for once for all the players', async () => {
  const { service, asked } = createService(['BTC'], 365);
  const chart = await service.getChart(1, '24h');
  assert.deepEqual(chart.points, [
    { time: START, usd: 100 },
    { time: START + 30 * 60_000, usd: 120 },
    { time: Date.parse(NOW), usd: 130 },
  ]);
  await service.getChart(1, '24h');
  assert.deepEqual(asked, ['1 15m 96']);
});

test('only the coins and the periods of the plan', async () => {
  const { service, asked } = createService(['BTC'], 365);
  assert.deepEqual(service.list, { coinIds: [1], periods: ['24h', '7d', '30d', '1y'] });
  for (const [id, period] of [[1027, '24h'], [1, 'all'], [1, 'constructor']] as const) {
    await assert.rejects(service.getChart(id, period), { status: 404 });
  }
  assert.equal(asked.length, 0);
  assert.deepEqual(createService(['ALL'], 6000).service.list.coinIds, COIN_IDS);
  assert.ok(createService(['ALL'], 6000).service.list.periods.includes('all'));
});
