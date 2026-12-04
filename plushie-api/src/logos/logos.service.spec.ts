import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { Logger } from '@nestjs/common';
import { CoinInfoService } from '../coin-info/coin-info.service.js';
import { CoinsService } from '../coins/coins.service.js';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config, type Plan } from '../config/config.js';
import { LinksService } from '../links/links.service.js';
import { LogosService } from './logos.service.js';

const IMAGES = 'https://s2.coinmarketcap.com/static/img/coins';

/** CoinMarketCap, played by the test. */
const cmc = { images: IMAGES, imageType: 'image/png', asked: [] as { url: URL; headers: Headers }[] };
const infosAsked = () => cmc.asked.filter(({ url }) => url.pathname === '/v2/cryptocurrency/info').length;
const imagesAsked = () => cmc.asked.filter(({ url }) => url.pathname.endsWith('.png'));

function answer(url: URL): Response {
  if (url.pathname.endsWith('.png')) {
    return new Response(`image ${url.pathname}`, { headers: { 'Content-Type': cmc.imageType } });
  }
  const status = { error_code: '0', error_message: '', credit_count: 1 };
  if (url.pathname === '/v1/key/info') {
    const plan = { credit_limit_monthly: 15000, rate_limit_minute: 50 };
    return Response.json({ data: { plan, usage: { current_month: { credits_used: 0 } } }, status });
  }
  if (url.pathname === '/v1/cryptocurrency/map') {
    return Response.json({ data: [{ id: 5001, symbol: 'C', name: 'Coin', rank: 9 }], status });
  }
  const coin = (id: number) => ({ id, slug: `coin-${id}`, logo: `${cmc.images}/64x64/${id}.png`, urls: {} });
  return Response.json({ data: { 1: coin(1), 1027: coin(1027), 5001: coin(5001) }, status });
}

function createServices() {
  const plan: Plan = { name: 'test', requestsPerMinute: 50, creditsPerMonth: 15000, refresh: DEFAULT_REFRESH, streamedCoins: [], searchedCoinsPerDay: 2, chartCoins: ['BTC'], chartDays: 1 };
  const config = { apiKey: 'key', plan } as Config;
  const client = new CoinMarketCapClient(config);
  const coins = new CoinsService(client, config);
  const coinInfo = new CoinInfoService(client);
  return { logos: new LogosService(coins, coinInfo, client), links: new LinksService(coins, coinInfo) };
}

beforeEach(() => {
  Logger.overrideLogger(false);
  Object.assign(cmc, { images: IMAGES, imageType: 'image/png', asked: [] });
  mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    cmc.asked.push({ url, headers: new Headers(init.headers) });
    return answer(url);
  });
});

afterEach(() => mock.restoreAll());

test('gives the large logo, read once and without the key', async () => {
  const { logos } = createServices();
  const [logo] = await Promise.all([logos.getLogo('btc'), logos.getLogo('BTC')]);
  assert.equal(logo.toString(), 'image /static/img/coins/200x200/1.png');
  const asked = imagesAsked();
  assert.equal(asked.length, 1);
  assert.equal(asked[0].headers.has('X-CMC_PRO_API_KEY'), false);
});

test('logos and links share one request', async () => {
  const { logos, links } = createServices();
  await Promise.all([logos.getLogo('BTC'), logos.getLogo('ETH'), links.getLinks('BTC')]);
  assert.equal(infosAsked(), 1);
});

test("only images, and only from CoinMarketCap's own addresses", async () => {
  cmc.imageType = 'text/html';
  await assert.rejects(createServices().logos.getLogo('BTC'), { status: 503 });
  cmc.images = 'https://elsewhere.example';
  cmc.asked = [];
  await assert.rejects(createServices().logos.getLogo('BTC'), { status: 503 });
  assert.equal(imagesAsked().length, 0);
});

test('an unknown coin is refused without asking CoinMarketCap', async () => {
  await assert.rejects(createServices().logos.getLogo('NOCOIN'), { status: 404 });
  assert.equal(cmc.asked.length, 0);
});

test('any other coin of the list has its logo and links, for one request', async () => {
  const { logos, links } = createServices();
  assert.match((await logos.getLogo('5001')).toString(), /5001/);
  assert.equal((await links.getLinks('5001')).length, 1);
  assert.equal(infosAsked(), 1);
});
