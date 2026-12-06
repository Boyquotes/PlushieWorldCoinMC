import assert from 'node:assert/strict';
import { test } from 'node:test';
import { language } from '../src/i18n/language.ts';
import { LANGUAGES } from '../src/i18n/languages.ts';
import { parseCredits } from '../src/market/credits.ts';
import { parseChart } from '../src/market/charts.ts';
import { formatBigUsd, formatChange, formatPoints, formatUsd } from '../src/market/format.ts';
import { fearGreedColor, parseFearGreed } from '../src/market/fearGreed.ts';
import { parseCandles } from '../src/market/candles.ts';
import { parseCategories } from '../src/market/categories.ts';
import { parseCexDex } from '../src/market/cexDex.ts';
import { parseWeights } from '../src/market/cmc20.ts';
import { parseDexLists } from '../src/market/dex.ts';
import { parseIndicators, totalsHourChange, type Indicator } from '../src/market/indicators.ts';
import { searchBoxes } from '../src/kiosk/search.ts';
import { parseLiquidations } from '../src/market/liquidations.ts';
import { parseLinks } from '../src/market/links.ts';
import { parsePrice } from '../src/market/prices.ts';
import { parseRwa } from '../src/market/rwa.ts';
import { parseCoins, parseMovers, parseNewCoins } from '../src/market/trending.ts';
import { parseMarketChange, weatherOf } from '../src/market/weather.ts';
import { CANDLE_BOARD, FAR_BOARDS, FORECOURT, GUIDE_BOARD, PRICE_BOXES, SOCIALS_BOARD, WORLD_SIZE, chartBoardOf } from '../src/world/layout.ts';
import { CMC_SOCIALS } from '../src/world/SocialsBoard.ts';

// English.
language.choose(LANGUAGES[0]);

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

test('the weather follows the market, and only valid changes are read', () => {
  assert.deepEqual([-5, -0.01].map(weatherOf), ['gray', 'gray']);
  assert.deepEqual([0, 0.8, 1.5].map(weatherOf), ['cloudy', 'cloudy', 'cloudy']);
  assert.deepEqual([1.51, 9].map(weatherOf), ['sunny', 'sunny']);
  assert.equal(parseMarketChange({ change24h: -0.5 }), -0.5);
  for (const bad of [null, 'x', {}, { change24h: '1' }, { change24h: NaN }, { change24h: null }]) {
    assert.equal(parseMarketChange(bad), null);
  }
});

test('charts keep their valid points, and need two', () => {
  const point = (time: number, usd: unknown) => ({ time, usd });
  assert.deepEqual(parseChart({ points: [point(1, 2), point(2, null), point(3, 4)] }), [point(1, 2), point(3, 4)]);
  for (const bad of [null, {}, { points: 'x' }, { points: [point(1, 2)] }, { points: [null, 3] }]) {
    assert.equal(parseChart(bad), null);
  }
});

test('only valid indicators are read, with their valid points', () => {
  const indicator = { id: 'total', name: 'TOTAL', unit: 'usd', value: 5, change24h: null, change1h: null, volume24h: null, note: null, points: [{ time: 1, value: 2 }] };
  assert.deepEqual(parseIndicators([indicator]), [indicator]);
  const bad = [null, 'x', { ...indicator, unit: 'kg' }, { ...indicator, value: '5' }, { ...indicator, id: 1 }];
  assert.deepEqual(parseIndicators([...bad, { ...indicator, points: [null, { time: 1, value: 2 }, { time: 2 }] }]), [indicator]);
  for (const none of [null, {}, [], bad]) assert.equal(parseIndicators(none), null);
});

test("the horns' hour is the average of TOTAL, TOTAL2, and TOTAL3, of those that say it", () => {
  const of = (id: string, change1h: number | null): Indicator => {
    return { id, name: 'X', unit: 'usd', value: 5, change24h: 9, change1h, volume24h: null, note: null, points: [] };
  };
  assert.equal(totalsHourChange([of('total', -1), of('total2', -2), of('total3', -3), of('cmc20', -30)]), -2);
  assert.equal(totalsHourChange([of('total', -1), of('total2', null), of('total3', 2)]), 0.5);
  assert.equal(totalsHourChange([of('total', null), of('btc-dominance', 4)]), null);
});

test('the credits left are read from a valid status', () => {
  const status = { creditsLeftThisMonth: 14485, creditsResetAt: '2027-01-01T00:00:00.000Z', plan: { creditsPerMonth: 15000 } };
  const credits = { left: 14485, perMonth: 15000, resetAt: Date.parse('2027-01-01T00:00:00.000Z') };
  assert.deepEqual(parseCredits(status), credits);
  for (const creditsResetAt of [null, undefined, 'soon']) {
    assert.deepEqual(parseCredits({ ...status, creditsResetAt }), { ...credits, resetAt: null });
  }
  for (const bad of [null, 'x', {}, { ...status, plan: null }, { ...status, creditsLeftThisMonth: '1' }]) {
    assert.equal(parseCredits(bad), null);
  }
});

test('prices and changes are written with the digits that count', () => {
  assert.deepEqual([60123.4, 72.1, 0.0590451, 0.0000034666].map(formatUsd), ['$60,123', '$72.10', '$0.059045', '$0.000003467']);
  assert.deepEqual([2.5, -0.4].map(formatChange), ['▲ 2.50%', '▼ 0.40%']);
  assert.deepEqual([1923991334935, 67305936794, 113.15].map(formatBigUsd), ['$1.92T', '$67.31B', '$113.15']);
  assert.equal(formatPoints(-1.68), '▼ 1.68 pts');
});

test('only valid liquidations are read', () => {
  const periods = Object.fromEntries(['1h', '4h', '24h'].map((period) => [period, { long: 2, short: 1 }]));
  const group = { exchanges: ['Binance'], periods };
  const all = { total: group, cex: group, dex: { ...group, exchanges: [] } };
  assert.deepEqual(parseLiquidations(all), all);
  const { '4h': _, ...incomplete } = periods;
  for (const bad of [null, 'x', {}, { ...all, dex: undefined }, { ...all, cex: { ...group, periods: incomplete } }, { ...all, total: { ...group, exchanges: [1] } }]) {
    assert.equal(parseLiquidations(bad), null);
  }
});

test('only valid weights, volumes, and categories are read', () => {
  const weight = { symbol: 'BTC', name: 'Bitcoin', percent: 69 };
  assert.deepEqual(parseWeights([weight, null, { ...weight, percent: '69' }]), [weight]);
  assert.equal(parseWeights([]), null);

  const coin = { symbol: 'BTC', cex: 9, dex: 1 };
  const volumes = { total: { cex: 9, dex: 1 }, coinCount: 1, coins: [coin] };
  assert.deepEqual(parseCexDex({ ...volumes, coins: [coin, null, { symbol: 'X', cex: 1 }] }), volumes);
  for (const bad of [null, {}, { ...volumes, total: { cex: 1 } }, { ...volumes, coins: null }]) assert.equal(parseCexDex(bad), null);

  const doge = { symbol: 'DOGE', name: 'Dogecoin', usd: 0.1, change24h: -3 };
  const memes = { id: 'a', name: 'Memes', coinCount: 2, marketCap: 5, coins: [doge] };
  assert.deepEqual(parseCategories([memes, null, { ...memes, id: 1 }]), [memes]);
  const [loose] = parseCategories([{ ...memes, marketCap: 'x', coins: [{ ...doge, change24h: undefined }, { ...doge, usd: null }] }])!;
  assert.deepEqual([loose.marketCap, loose.coins], [null, [{ ...doge, change24h: null }]]);
  assert.equal(parseCategories([]), null);
});

test('only valid trending coins, gainers, losers, and recently added coins are read', () => {
  const coin = { symbol: 'PEPE', name: 'Pepe', rank: 30, usd: 0.001, change24h: 4 };
  assert.deepEqual(parseCoins([coin, { symbol: 'X' }, null]), [coin]);
  assert.deepEqual(parseCoins([{ ...coin, rank: null, change24h: 'up' }]), [{ ...coin, rank: null, change24h: null }]);
  assert.equal(parseCoins([]), null);
  assert.deepEqual(parseMovers({ gainers: [coin], losers: 'none' }), { gainers: [coin], losers: [] });
  assert.equal(parseMovers({}), null);
  const added = { ...coin, addedAt: '2026-12-06T12:00:00.000Z' };
  assert.deepEqual(parseNewCoins([added, { ...coin, addedAt: 'bad' }, { symbol: 'X' }]), [
    added,
    { ...coin, addedAt: null },
  ]);
  assert.equal(parseNewCoins([]), null);
});

test('only valid RWA assets are read', () => {
  const asset = {
    symbol: 'GOLD',
    name: 'Gold',
    rank: 1,
    assetType: 'commodity',
    usd: 3760.73,
    marketCap: 4_604_214_604,
    volume24h: 240_639_157,
    change24h: null,
  };
  assert.deepEqual(parseRwa([asset, { symbol: 'BAD' }, null]), [asset]);
  assert.deepEqual(parseRwa([{ ...asset, rank: null, assetType: '', marketCap: 'x', volume24h: undefined, change24h: 1.2 }]), [
    { ...asset, rank: null, assetType: null, marketCap: null, volume24h: null, change24h: 1.2 },
  ]);
  assert.equal(parseRwa([]), null);
});

test('candles are read with two valid ones at least', () => {
  const candle = { time: 1, open: 2, high: 3, low: 1, close: 2 };
  const candles = { symbol: 'BTC', interval: '1h', candles: [candle, candle, { ...candle, high: null }], usd: 2 };
  assert.equal(parseCandles(candles)?.candles.length, 2);
  assert.equal(parseCandles({ ...candles, candles: [candle] }), null);
  assert.equal(parseCandles({ ...candles, usd: 'x' }), null);
});

test('only valid DEX tokens are read', () => {
  const token = { symbol: 'AERO', name: 'Aero', chain: 'Base', usd: 0.3, change24h: -6 };
  assert.deepEqual(parseDexLists({ trending: [token, { symbol: 'X' }], gainers: [] }), { trending: [token], gainers: [] });
  assert.equal(parseDexLists({ trending: [], gainers: 'none' }), null);
});

test('the panels at the far end stand inside the hedge, and they and the candles are turned to the middle', () => {
  const half = WORLD_SIZE / 2;
  for (const { position: [x, , z] } of FAR_BOARDS) assert.ok(z < -30 && z > -(half - 2) && Math.abs(x) < half - 4);
  for (const { position: [x, , z], yaw } of [...FAR_BOARDS, CANDLE_BOARD]) {
    // Their front (+Z) points to the middle of the world.
    assert.ok(Math.sin(yaw) * -x + Math.cos(yaw) * -z > 0.99 * Math.hypot(x, z));
  }
});

test('no two charts stand in the same place', () => {
  const boards = PRICE_BOXES.map((block) => chartBoardOf(block).board.position);
  boards.forEach(([x1, , z1], i) =>
    boards.slice(i + 1).forEach(([x2, , z2]) => assert.ok(Math.abs(z1 - z2) >= 1 || Math.abs(x1 - x2) >= 5.2))
  );
});

test('the socials board mirrors the guide board in the forecourt and links all 8 official CoinMarketCap socials', () => {
  assert.equal(SOCIALS_BOARD.position[0], -GUIDE_BOARD.position[0]);
  assert.equal(SOCIALS_BOARD.position[2], GUIDE_BOARD.position[2]);
  assert.equal(SOCIALS_BOARD.yaw, -GUIDE_BOARD.yaw);
  assert.ok(Math.abs(SOCIALS_BOARD.position[0]) + SOCIALS_BOARD.size[0] / 2 < FORECOURT.width / 2);
  assert.equal(CMC_SOCIALS.length, 8);
  assert.equal(new Set(CMC_SOCIALS.map(({ id }) => id)).size, 8);
  for (const { url } of CMC_SOCIALS) assert.ok(url.startsWith('https://'), url);
});
