import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { CategoriesService } from '../categories/categories.service.js';
import { CATEGORIES } from '../categories/categories.js';
import { CexDexService } from '../cex-dex/cex-dex.service.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { ListingsService } from './listings.service.js';

/** The basic plan's times. */
const CONFIG = { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config;

const coin = (symbol: string, tags: string[], cex: number, dex: number, price: number | null = 1) => ({
  symbol,
  name: symbol,
  tags,
  quote: [{ symbol: 'USD', price, percent_change_24h: -1, cex_volume_24h: cex, dex_volume_24h: dex }],
});
const COINS = [
  coin('BTC', ['layer-1'], 90, 10),
  coin('USDT', ['stablecoin'], 5000, 5000),
  coin('DOGE', ['memes'], 5, 0),
  coin('NONE', ['memes'], 0, 0, null),
  coin('PEPE', ['memes'], 100, 50),
];

function createServices() {
  let listed = 0;
  const listings = async () => {
    listed++;
    return COINS;
  };
  const categories = async () => CATEGORIES.map(({ id, tag }) => ({ id, name: tag, num_tokens: 7, market_cap: 9 }));
  const client = { listings, categories } as unknown as CoinMarketCapClient;
  const service = new ListingsService(client, CONFIG);
  return { categories: new CategoriesService(client, service, CONFIG), cexDex: new CexDexService(service), listed: () => listed };
}

test('a category has its coins that have a price, the best ranked first, and one without coins is left out', async () => {
  const categories = await createServices().categories.getAll();
  assert.deepEqual(categories.map(({ name }) => name), ['memes', 'layer-1', 'stablecoin']);
  assert.deepEqual(categories[0].coins.map(({ symbol }) => symbol), ['DOGE', 'PEPE']);
  assert.deepEqual([categories[0].coinCount, categories[0].marketCap], [7, 9]);
});

test('volumes are without stablecoins, the most traded coins first', async () => {
  const { total, coinCount, coins } = await createServices().cexDex.get();
  assert.deepEqual([total, coinCount], [{ cex: 195, dex: 60 }, 4]);
  assert.deepEqual(coins.slice(0, 2), [{ symbol: 'PEPE', cex: 100, dex: 50 }, { symbol: 'BTC', cex: 90, dex: 10 }]);
});

test('both use the same listings, asked for once', async () => {
  const { categories, cexDex, listed } = createServices();
  await Promise.all([categories.getAll(), cexDex.get()]);
  await categories.getAll();
  assert.equal(listed(), 1);
});
