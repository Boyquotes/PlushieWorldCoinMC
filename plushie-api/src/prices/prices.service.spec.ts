import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { Logger } from '@nestjs/common';
import { CoinsService } from '../coins/coins.service.js';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config, type Plan } from '../config/config.js';
import { PricesService } from './prices.service.js';

const PLAN: Plan = { name: 'test', requestsPerMinute: 50, creditsPerMonth: 15000, refresh: DEFAULT_REFRESH, streamedCoins: [], searchedCoinsPerDay: 2, chartCoins: [], chartDays: 1 };
const HOUR_MS = 3_600_000;

/** CoinMarketCap, played by the test. */
const cmc = { price: 60000, creditsUsed: 0, down: false, asked: [] as URL[] };
const quotesAsked = () => cmc.asked.filter((url) => url.pathname.endsWith('/quotes/latest')).length;

function answer(url: URL) {
  if (cmc.down) return { status: { error_code: 1011, error_message: 'Too many requests', credit_count: 0 } };
  const ok = { error_code: '0', error_message: '', credit_count: 1 };
  if (url.pathname === '/v1/key/info') {
    const plan = { credit_limit_monthly: 15000, rate_limit_minute: 50 };
    const usage = { current_month: { credits_used: cmc.creditsUsed } };
    return { data: { plan, usage }, status: { ...ok, credit_count: 0 } };
  }
  if (url.pathname === '/v1/cryptocurrency/map') {
    const coin = (id: number) => ({ id, symbol: `C${id}`, name: `Coin ${id}`, rank: id });
    return { data: [1, 5001, 5002, 5003, 5004].map(coin), status: { ...ok, credit_count: 0 } };
  }
  const quote = [{ symbol: 'USD', price: cmc.price, percent_change_24h: -2.5, last_updated: '2026-12-02T10:00:00.000Z' }];
  const data = [
    { id: 1, name: 'Bitcoin', symbol: 'BTC', cmc_rank: 1, quote },
    { id: 1027, name: 'Ethereum', symbol: 'ETH', cmc_rank: 2, quote: [{ ...quote[0], price: 2000 }] },
    { id: 5426, name: 'Solana', symbol: 'SOL', cmc_rank: 7, quote: [{ ...quote[0], price: 80 }] },
    { id: 1839, name: 'BNB', symbol: 'BNB', cmc_rank: 4, quote: [{ ...quote[0], price: 600 }] },
    { id: 52, name: 'XRP', symbol: 'XRP', cmc_rank: 5, quote: [{ ...quote[0], price: 1.2 }] },
    { id: 74, name: 'Dogecoin', symbol: 'DOGE', cmc_rank: 9, quote: [{ ...quote[0], price: 0.08 }] },
    { id: 2010, name: 'Cardano', symbol: 'ADA', cmc_rank: 12, quote: [{ ...quote[0], price: 0.2 }] },
    { id: 1958, name: 'TRON', symbol: 'TRX', cmc_rank: 8, quote: [{ ...quote[0], price: 0.3 }] },
    { id: 1975, name: 'Chainlink', symbol: 'LINK', cmc_rank: 20, quote: [{ ...quote[0], price: 8 }] },
    { id: 32196, name: 'Hyperliquid', symbol: 'HYPE', cmc_rank: 13, quote: [{ ...quote[0], price: 40 }] },
  ];
  const asked = (url.searchParams.get('id') ?? '').split(',').map(Number);
  const others = [5001, 5002].filter((id) => asked.includes(id));
  const otherData = others.map((id) => ({ id, name: `Coin ${id}`, symbol: `C${id}`, cmc_rank: id, quote }));
  const withoutPrice = { id: 5004, name: 'None', symbol: 'NONE', cmc_rank: null, quote: [{ ...quote[0], price: null }] };
  return { data: [...data, ...otherData, withoutPrice], status: ok };
}

function createService(plan: Partial<Plan> = {}) {
  const config = { apiKey: 'key', plan: { ...PLAN, ...plan } } as Config;
  const client = new CoinMarketCapClient(config);
  return new PricesService(client, new CoinsService(client, config), config);
}

beforeEach(() => {
  Logger.overrideLogger(false);
  Object.assign(cmc, { price: 60000, creditsUsed: 0, down: false, asked: [] });
  mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  mock.method(globalThis, 'fetch', async (url: URL) => {
    cmc.asked.push(url);
    return new Response(JSON.stringify(answer(url)), { status: cmc.down ? 429 : 200 });
  });
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

test('gives the price, from official addresses only', async () => {
  assert.deepEqual(await createService().getPrice('btc'), {
    id: 1,
    symbol: 'BTC',
    name: 'Bitcoin',
    rank: 1,
    usd: 60000,
    change24h: -2.5,
    updatedAt: '2026-12-02T10:00:00.000Z',
    stale: false,
  });
  for (const { origin } of cmc.asked) assert.equal(origin, 'https://pro-api.coinmarketcap.com');
});

test('all the coins come in one request', async () => {
  const service = createService();
  assert.equal((await service.getPrice('BTC')).usd, 60000);
  assert.equal((await service.getPrice('ETH')).usd, 2000);
  assert.equal((await service.getPrice('SOL')).usd, 80);
  assert.equal((await service.getPrice('BNB')).usd, 600);
  assert.equal((await service.getPrice('XRP')).usd, 1.2);
  assert.equal((await service.getPrice('DOGE')).usd, 0.08);
  assert.equal((await service.getPrice('ADA')).usd, 0.2);
  assert.equal((await service.getPrice('TRX')).usd, 0.3);
  assert.equal((await service.getPrice('LINK')).usd, 8);
  assert.equal((await service.getPrice('HYPE')).usd, 40);
  assert.equal(quotesAsked(), 1);
  assert.equal(cmc.asked.at(-1)?.searchParams.get('id'), '1,1027,5426,1839,52,74,2010,1958,1975,32196');
});

test('many players cost one request per refresh', async () => {
  const service = createService();
  await Promise.all(Array.from({ length: 20 }, () => service.getPrice('BTC')));
  mock.timers.tick(299_000);
  await service.getPrice('BTC');
  assert.equal(quotesAsked(), 1);

  cmc.price = 61000;
  mock.timers.tick(1_000);
  assert.equal((await service.getPrice('BTC')).usd, 61000);
  assert.equal(quotesAsked(), 2);
});

test('keeps the last price when CoinMarketCap fails, and waits before asking again', async () => {
  const service = createService();
  await service.getPrice('BTC');
  cmc.down = true;
  mock.timers.tick(300_000);
  const price = await service.getPrice('BTC');
  assert.deepEqual([price.usd, price.stale], [60000, true]);
  await service.getPrice('BTC');
  assert.equal(quotesAsked(), 2);

  cmc.down = false;
  mock.timers.tick(60_000);
  assert.equal((await service.getPrice('BTC')).stale, false);
});

test('without any price yet, says it is not available', async () => {
  cmc.down = true;
  await assert.rejects(createService().getPrice('BTC'), { status: 503 });
});

test('an unknown coin is refused without asking CoinMarketCap', async () => {
  for (const symbol of ['NOCOIN', 'constructor']) {
    await assert.rejects(createService().getPrice(symbol), { status: 404 });
  }
  assert.equal(quotesAsked(), 0);
});

test('stops when the month is spent, by other programs too, and starts again the next month', async () => {
  const service = createService();
  cmc.creditsUsed = 15000;
  await assert.rejects(service.getPrice('BTC'), { status: 503 });
  assert.equal(quotesAsked(), 0);

  cmc.creditsUsed = 0;
  mock.timers.tick(HOUR_MS);
  assert.equal((await service.getPrice('BTC')).usd, 60000);
});

test("never goes past the plan's requests per minute", async () => {
  // The usage, then one price.
  const service = createService({ requestsPerMinute: 2, refresh: { ...DEFAULT_REFRESH, prices: 1000 } });
  await service.getPrice('BTC');
  mock.timers.tick(1_000);
  assert.equal((await service.getPrice('BTC')).stale, true);
  assert.equal(cmc.asked.length, 2);
  mock.timers.tick(60_000);
  assert.equal((await service.getPrice('BTC')).stale, false);
});

test('any other coin of the list has a price, asked for at once, then renewed with the others', async () => {
  const service = createService();
  await service.getPrice('BTC');
  const [price] = await Promise.all([service.getPrice('5001'), service.getPrice('5001')]);
  assert.equal(price.symbol, 'C5001');
  assert.equal(quotesAsked(), 2);
  await service.getPrice('5001');
  assert.equal(quotesAsked(), 2);
  mock.timers.tick(300_000);
  await service.getPrice('BTC');
  assert.equal(quotesAsked(), 3);
  assert.equal((await service.getPrice('5001')).stale, false);
  assert.equal(quotesAsked(), 3);
});

test('a coin nobody asks for any more is no longer renewed', async () => {
  const service = createService();
  await service.getPrice('5001');
  mock.timers.tick(600_000);
  await service.getPrice('BTC');
  assert.ok(!cmc.asked.at(-1)?.searchParams.get('id')?.includes('5001'));
});

test("in the month's last tenth of credits, other coins are no longer searched for, and the boxes keep their price", async () => {
  // 13,500 of the 15,000 credits spent, by this API or other programs.
  cmc.creditsUsed = 13_500;
  const service = createService();
  assert.equal((await service.getPrice('BTC')).symbol, 'BTC');
  await assert.rejects(service.getPrice('5001'), { status: 429 });
});

test('coins that do not exist cost nothing, those without a price only once, and others have a limit each day', async () => {
  const service = createService();
  await assert.rejects(service.getPrice('777777'), { status: 404 });
  assert.equal(quotesAsked(), 0);
  await assert.rejects(service.getPrice('5004'));
  const asked = quotesAsked();
  await assert.rejects(service.getPrice('5004'), { status: 404 });
  assert.equal(quotesAsked(), asked);
  await service.getPrice('5001');
  await assert.rejects(service.getPrice('5002'), { status: 429 });
  assert.equal((await service.getPrice('5001')).symbol, 'C5001');
  mock.timers.tick(24 * HOUR_MS);
  assert.equal((await service.getPrice('5002')).symbol, 'C5002');
});
