import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Logger } from '@nestjs/common';
import type { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { DEFAULT_REFRESH, type Config } from '../config/config.js';
import { FearGreedService } from './fear-greed.service.js';

/** The basic plan's times. */
const CONFIG = { plan: { refresh: DEFAULT_REFRESH } } as unknown as Config;

test('the index is asked for once for all the players', async () => {
  let asked = 0;
  const fearAndGreed = async () => ({ value: 11, value_classification: 'Extreme fear', nothing: asked++ });
  const service = new FearGreedService({ fearAndGreed } as unknown as CoinMarketCapClient, CONFIG);
  assert.deepEqual(await service.get(), { value: 11, label: 'Extreme fear' });
  await service.get();
  assert.equal(asked, 1);
});

test('without any index yet, says it is not available', async () => {
  Logger.overrideLogger(false);
  const fearAndGreed = () => Promise.reject(new Error('down'));
  const service = new FearGreedService({ fearAndGreed } as unknown as CoinMarketCapClient, CONFIG);
  await assert.rejects(service.get(), { status: 503 });
});
