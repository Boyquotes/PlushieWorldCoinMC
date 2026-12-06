import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { bestMoves, TrendingService } from './trending.service.js';

const coin = (symbol: string, rank: number | null, change: number | null, price: number | null = 1) => ({
  id: 1,
  symbol,
  name: symbol,
  cmc_rank: rank,
  quote: { USD: { price, percent_change_24h: change } },
});

test('rises and falls are those of the 500 best ranked, sorted, 10 at most', () => {
  const rising = [coin('A', 20, 5), coin('B', 900, 80), coin('C', 30, 12), coin('D', null, 50), coin('E', 40, -1), coin('F', 50, 7, null)];
  assert.deepEqual(
    bestMoves(rising, 1).map(({ symbol }) => symbol),
    ['C', 'A']
  );
  const falling = [coin('A', 20, -5), coin('B', 30, -12), coin('C', 40, 3)];
  assert.deepEqual(
    bestMoves(falling, -1).map(({ symbol }) => symbol),
    ['B', 'A']
  );
  const many = Array.from({ length: 30 }, (_, i) => coin(`X${i}`, i + 1, i + 1));
  assert.equal(bestMoves(many, 1).length, 10);
});

test('without a time in the plan, the lists are not there and cost nothing', async () => {
  let asked = 0;
  const client = {
    trending: async () => (asked++, []),
    gainersLosers: async () => (asked++, []),
    mostVisited: async () => (asked++, []),
    recentlyAdded: async () => (asked++, []),
  } as unknown as CoinMarketCapClient;
  const service = new TrendingService(client, { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config);
  await assert.rejects(service.getTrending(), { status: 404 });
  await assert.rejects(service.getMovers(), { status: 404 });
  await assert.rejects(service.getMostVisited(), { status: 404 });
  await assert.rejects(service.getRecentlyAdded(), { status: 404 });
  assert.equal(asked, 0);
});

test('the trending, most visited, and recently added coins are asked for once for all the players', async () => {
  let askedTrending = 0;
  let askedVisited = 0;
  let askedAdded = 0;
  const client = {
    trending: async () => (askedTrending++, [coin('PEPE', 30, 4), coin('NONE', 40, 1, null)]),
    mostVisited: async () => (askedVisited++, [coin('SOL', 5, -2.5), coin('BAD', 10, 1, null)]),
    recentlyAdded: async () => (
      askedAdded++,
      [
        { ...coin('NEW1', null, 12.5, 0.42), date_added: '2026-12-06T12:00:00.000Z' },
        { ...coin('NOPRICE', null, null, null), date_added: '2026-12-06T11:00:00.000Z' },
        { ...coin('NEW2', 3200, null, 1.1), date_added: 'not-a-date' },
      ]
    ),
  } as unknown as CoinMarketCapClient;
  const config = {
    plan: {
      refresh: { ...DEFAULT_REFRESH, trending: 600_000, 'most-visited': 600_000, 'recently-added': 600_000 },
    },
  } as unknown as Config;
  const service = new TrendingService(client, config);
  assert.deepEqual(await service.getTrending(), [{ symbol: 'PEPE', name: 'PEPE', rank: 30, usd: 1, change24h: 4 }]);
  await service.getTrending();
  assert.equal(askedTrending, 1);

  assert.deepEqual(await service.getMostVisited(), [{ symbol: 'SOL', name: 'SOL', rank: 5, usd: 1, change24h: -2.5 }]);
  await service.getMostVisited();
  assert.equal(askedVisited, 1);

  assert.deepEqual(await service.getRecentlyAdded(), [
    { symbol: 'NEW1', name: 'NEW1', rank: null, usd: 0.42, change24h: 12.5, addedAt: '2026-12-06T12:00:00.000Z' },
    { symbol: 'NEW2', name: 'NEW2', rank: 3200, usd: 1.1, change24h: null, addedAt: null },
  ]);
  await service.getRecentlyAdded();
  assert.equal(askedAdded, 1);
});
