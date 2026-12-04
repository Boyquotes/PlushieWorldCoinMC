import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { Logger } from '@nestjs/common';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { PlanBudget } from '../coinmarketcap/plan-budget.js';
import { DEFAULT_REFRESH, type Config, type Plan } from '../config/config.js';
import { PriceStream, sockets } from './price-stream.js';

const PLAN: Plan = { name: 'test', requestsPerMinute: 50, creditsPerMonth: 100, refresh: DEFAULT_REFRESH, streamedCoins: ['BTC', 'ETH', 'NOPE'], searchedCoinsPerDay: 1, chartCoins: [], chartDays: 1 };

/** The sockets opened, played by the test. */
let opened: { url: string; sent: string[]; closed: boolean; socket: WebSocket }[] = [];

function createStream() {
  const budget = new PlanBudget(PLAN);
  const stream = new PriceStream({ budget } as unknown as CoinMarketCapClient, { apiKey: 'key', plan: PLAN } as Config);
  return { stream, budget };
}

const push = (cid: number, p: number, ts: number) =>
  opened.at(-1)!.socket.onmessage!({ data: JSON.stringify({ type: 'data', channel: 'market@crypto_latest_price', data: { cid, p, p24h: -1 }, ts }) } as MessageEvent);

beforeEach(() => {
  Logger.overrideLogger(false);
  opened = [];
  mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  mock.method(sockets, 'open', (url: string) => {
    const entry = { url, sent: [] as string[], closed: false, socket: {} as WebSocket };
    entry.socket = { send: (text: string) => entry.sent.push(text), close: () => (entry.closed = true) } as unknown as WebSocket;
    opened.push(entry);
    return entry.socket;
  });
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

test('opens only when a streamed price is asked for, and subscribes to the boxes named', () => {
  const { stream } = createStream();
  assert.deepEqual(stream.coinIds, [1, 1027]);
  assert.equal(stream.latest(5426), null);
  assert.equal(opened.length, 0);
  assert.equal(stream.latest(1), null);
  assert.equal(opened.length, 1);
  assert.match(opened[0].url, /CMC_PRO_API_KEY=key/);
  opened[0].socket.onopen!({} as Event);
  assert.deepEqual(JSON.parse(opened[0].sent[0]).params, { crypto_ids: [1, 1027] });
});

test('each price received is kept while fresh, and costs its part of a credit', () => {
  const { stream, budget } = createStream();
  stream.latest(1);
  push(1, 50000, Date.now());
  push(1, 50010, Date.now());
  assert.deepEqual(stream.latest(1), { usd: 50010, change24h: -1, time: 1_000_000 });
  assert.equal(budget.creditsLeftThisMonth, 99);
  mock.timers.tick(31_000);
  assert.equal(stream.latest(1), null);
});

test('closes when nobody asks any more, and opens again when somebody does', () => {
  const { stream } = createStream();
  stream.latest(1);
  mock.timers.tick(2 * 60_000);
  assert.equal(opened[0].closed, true);
  stream.latest(1);
  assert.equal(opened.length, 2);
});
