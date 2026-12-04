import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { DexService, toTokens } from './dex.service.js';

const token = (n: string, sym: string, plt: string, ch24h: string, p = '2') => ({ n, sym, plt, addr: 'x', p, mcap: '1', liqUsd: '900000', ch24h });

test('a token is once on a list, in percent, and only with all its figures', () => {
  const tokens = toTokens([token('Aero', 'AERO', 'Base', '-0.067'), token('Aero', 'AERO', 'Ethereum', '0.1'), token('Bad', 'BAD', 'Base', 'x')]);
  assert.deepEqual(tokens, [{ symbol: 'AERO', name: 'Aero', chain: 'Base', usd: 2, change24h: -6.7, liquidity: 900000 }]);
});

test('rises too large to be believed are left out, with a filter on what is asked', async () => {
  const queries: object[] = [];
  const dexTokens = async (list: string, query: object) => {
    queries.push(query);
    return list === 'gainer-loser/list' ? [token('Fake', 'F', 'Solana', '167.4'), token('Grow', 'GROW', 'Ethereum', '1.49')] : [token('Aero', 'AERO', 'Base', '-0.06')];
  };
  const config = { plan: { refresh: { ...DEFAULT_REFRESH, dex: 600_000 } } } as unknown as Config;
  const lists = await new DexService({ dexTokens } as unknown as CoinMarketCapClient, config).get();
  assert.deepEqual(lists.gainers.map(({ symbol }) => symbol), ['GROW']);
  assert.deepEqual(lists.trending.map(({ symbol }) => symbol), ['AERO']);
  assert.ok(queries.every((query) => 'filter' in query));
});
