import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { RwaService, toRwaAssets } from './rwa.service.js';

test('RWA assets are read from live v5 quotes (average_tokenized_price) or legacy quote objects, keeping only those with a price', () => {
  const parsed = toRwaAssets([
    {
      rwa_id: 1,
      symbol: 'GOLD',
      name: 'Gold',
      rwa_rank: 1,
      asset_type: 'commodity',
      quotes: [
        {
          symbol: 'USD',
          average_tokenized_price: 3760.73,
          tokenized_market_cap: 4_604_214_604,
          tokenized_volume_24h: 240_639_157,
        },
      ],
    },
    {
      rwa_id: 2,
      symbol: 'XAUT',
      name: 'Tether Gold',
      rwa_rank: 2,
      asset_type: 'commodity',
      quote: { USD: { price: 2700.5, market_cap: 1_500_000_000, volume_24h: 50_000_000, percent_change_24h: 1.25 } },
    },
    {
      rwa_id: 3,
      symbol: 'NOPRICE',
      name: 'Missing Price',
      rwa_rank: 3,
      quotes: [{ symbol: 'USD', average_tokenized_price: null }],
    },
  ]);

  assert.deepEqual(parsed, [
    {
      symbol: 'GOLD',
      name: 'Gold',
      rank: 1,
      assetType: 'commodity',
      usd: 3760.73,
      marketCap: 4_604_214_604,
      volume24h: 240_639_157,
      change24h: null,
    },
    {
      symbol: 'XAUT',
      name: 'Tether Gold',
      rank: 2,
      assetType: 'commodity',
      usd: 2700.5,
      marketCap: 1_500_000_000,
      volume24h: 50_000_000,
      change24h: 1.25,
    },
  ]);
});

test('RWA assets are asked for once for all the players, capped at 10', async () => {
  let asked = 0;
  const many = Array.from({ length: 15 }, (_, index) => ({
    rwa_id: index + 1,
    symbol: `RWA${index + 1}`,
    name: `Asset ${index + 1}`,
    rwa_rank: index + 1,
    asset_type: 'stock',
    quote: { USD: { price: 100 + index, market_cap: 1_000_000 * (index + 1), percent_change_24h: 0.5 } },
  }));
  const client = { rwaAssets: async () => (asked++, many) } as unknown as CoinMarketCapClient;
  const service = new RwaService(client, { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config);
  const first = await service.getAssets();
  const second = await service.getAssets();
  assert.equal(first.length, 10);
  assert.deepEqual(second, first);
  assert.equal(asked, 1);
});
