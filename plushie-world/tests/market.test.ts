import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseChart } from '../src/market/charts.ts';
import { formatChange, formatUsd } from '../src/market/format.ts';
import { fearGreedColor, parseFearGreed } from '../src/market/fearGreed.ts';
import { searchBoxes } from '../src/kiosk/search.ts';
import { parseLinks } from '../src/market/links.ts';
import { parsePrice } from '../src/market/prices.ts';
import { PRICE_BOXES } from '../src/world/layout.ts';

const PRICE = { symbol: 'BTC', rank: 1, usd: 60000, change24h: -2.5, stale: false };

test('only valid prices are read', () => {
  assert.deepEqual(parsePrice({ ...PRICE, name: 'Bitcoin' }), PRICE);
  assert.equal(parsePrice({ ...PRICE, rank: undefined })?.rank, null);
  assert.equal(parsePrice({ ...PRICE, change24h: null })?.change24h, null);
  for (const bad of [null, 'price', {}, { ...PRICE, usd: '60000' }, { ...PRICE, usd: null }]) {
    assert.equal(parsePrice(bad), null);
  }
});

test('only links to web pages are read', () => {
  const site = { label: 'Website', url: 'https://bitcoin.org/' };
  const bad = [null, 'link', {}, { label: 'X' }, { label: 'Bad', url: 'javascript:alert(1)' }, { label: 1, url: site.url }];
  assert.deepEqual(parseLinks([site, ...bad]), [site]);
});

test('boxes are found by symbol or name, symbols first', () => {
  const find = (text: string) => searchBoxes(text, PRICE_BOXES).map(({ symbol }) => symbol);
  assert.equal(find('').length, PRICE_BOXES.length);
  assert.deepEqual(find('tr'), ['TRX']);
  assert.deepEqual(find('bitcoin'), ['BTC']);
  assert.equal(find('b')[0], 'BTC');
  assert.deepEqual(find('zzz'), []);
});

test('the index goes from red to green, and only valid ones are read', () => {
  const [fear, greed] = [fearGreedColor(0), fearGreedColor(100)];
  assert.ok(fear >> 16 > ((fear >> 8) & 255) && greed >> 16 < ((greed >> 8) & 255));
  assert.equal(fearGreedColor(-5), fear);
  assert.equal(fearGreedColor(500), greed);
  assert.deepEqual(parseFearGreed({ value: 11, label: 'Extreme fear' }), { value: 11, label: 'Extreme fear' });
  for (const bad of [null, {}, { value: 101, label: 'x' }, { value: '11', label: 'x' }, { value: 11 }]) {
    assert.equal(parseFearGreed(bad), null);
  }
});

test('charts keep their valid points, and need two', () => {
  const point = (time: number, usd: unknown) => ({ time, usd });
  assert.deepEqual(parseChart({ points: [point(1, 2), point(2, null), point(3, 4)] }), [point(1, 2), point(3, 4)]);
  for (const bad of [null, {}, { points: 'x' }, { points: [point(1, 2)] }, { points: [null, 3] }]) {
    assert.equal(parseChart(bad), null);
  }
});

test('prices and changes are written with the digits that count', () => {
  assert.deepEqual([60123.4, 72.1, 0.0590451, 0.0000034666].map(formatUsd), ['$60,123', '$72.10', '$0.059045', '$0.000003467']);
  assert.deepEqual([2.5, -0.4].map(formatChange), ['▲ 2.50%', '▼ 0.40%']);
});
