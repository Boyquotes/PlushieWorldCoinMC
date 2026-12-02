import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CmcCoinInfo } from '../coinmarketcap/coinmarketcap.types.js';
import { toLinks } from './link.js';

const coin = (urls: CmcCoinInfo['urls']): CmcCoinInfo => ({ id: 1, slug: 'bitcoin', logo: '', urls });
const CMC_PAGE = { label: 'CoinMarketCap', url: 'https://coinmarketcap.com/currencies/bitcoin/' };

test('only the pages that exist, the first of each kind', () => {
  assert.deepEqual(toLinks(coin({ explorer: ['https://a.com/', 'https://b.com/'], website: ['https://btc.org/'], twitter: [] })), [
    { label: 'Website', url: 'https://btc.org/' },
    { label: 'Explorer', url: 'https://a.com/' },
    CMC_PAGE,
  ]);
});

test('chats are named after their service', () => {
  const chat = ['https://solana.com/discord', 'https://discord.gg/y', 'https://t.me/z', 'https://chat.example/'];
  assert.deepEqual(
    toLinks(coin({ chat })).map(({ label }) => label),
    ['Discord', 'Telegram', 'Chat', 'CoinMarketCap']
  );
});

test('only web addresses are kept', () => {
  assert.deepEqual(toLinks(coin({ website: ['javascript:alert(1)', 'nowhere', ''] })), [CMC_PAGE]);
});
