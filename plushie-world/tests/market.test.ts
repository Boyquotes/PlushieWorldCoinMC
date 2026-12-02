import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLinks } from '../src/market/links.ts';
import { parsePrice } from '../src/market/PriceFeed.ts';

const PRICE = { symbol: 'BTC', rank: 1, usd: 60000, change24h: -2.5, stale: false };

test('only valid prices are read', () => {
  assert.deepEqual(parsePrice({ ...PRICE, name: 'Bitcoin' }), PRICE);
  assert.equal(parsePrice({ ...PRICE, rank: undefined })?.rank, null);
  for (const bad of [null, 'price', {}, { ...PRICE, usd: '60000' }, { ...PRICE, change24h: null }]) {
    assert.equal(parsePrice(bad), null);
  }
});

test('only links to web pages are read', () => {
  const site = { label: 'Website', url: 'https://bitcoin.org/' };
  const bad = [null, 'link', {}, { label: 'X' }, { label: 'Bad', url: 'javascript:alert(1)' }, { label: 1, url: site.url }];
  assert.deepEqual(parseLinks([site, ...bad]), [site]);
});
