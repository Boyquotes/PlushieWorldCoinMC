import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcLiquidatedExchange } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';
import { DEX_IDS } from './dexes.js';

const PERIODS = ['1h', '4h', '24h'] as const;

/** What was liquidated over a time that ends now, in US dollars. */
export interface Liquidated {
  long: number;
  short: number;
}

/** Exchanges of one kind, as the game receives them. */
export interface LiquidationGroup {
  /** The one that liquidated the most over 24 hours first. */
  exchanges: string[];
  periods: Record<(typeof PERIODS)[number], Liquidated>;
}

export type Liquidations = Record<'total' | 'cex' | 'dex', LiquidationGroup>;

@Injectable()
export class LiquidationsService {
  private readonly kept: KeptValue<Liquidations>;

  /** One credit each time. */
  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    this.kept = new KeptValue('Liquidations', plan.refresh.liquidations, async () => toLiquidations(await coinMarketCap.liquidations()));
  }

  async get(): Promise<Liquidations> {
    const liquidations = await this.kept.get();
    if (!liquidations) throw new ServiceUnavailableException('The liquidations are not available now.');
    return liquidations;
  }
}

/** CoinMarketCap's total is the sum of its exchanges: no need to ask for it too. */
function toLiquidations(exchanges: readonly CmcLiquidatedExchange[]): Liquidations {
  if (exchanges.length === 0) throw new Error('No exchange in the answer');
  return {
    total: toGroup(exchanges),
    cex: toGroup(exchanges.filter(({ exchange_id }) => !DEX_IDS.has(exchange_id))),
    dex: toGroup(exchanges.filter(({ exchange_id }) => DEX_IDS.has(exchange_id))),
  };
}

function toGroup(exchanges: readonly CmcLiquidatedExchange[]): LiquidationGroup {
  const sumOf = (period: (typeof PERIODS)[number]): Liquidated => ({
    long: exchanges.reduce((sum, exchange) => sum + liquidated(exchange, period).long, 0),
    short: exchanges.reduce((sum, exchange) => sum + liquidated(exchange, period).short, 0),
  });
  const dayOf = (exchange: CmcLiquidatedExchange) => liquidated(exchange, '24h').long + liquidated(exchange, '24h').short;
  return {
    exchanges: [...exchanges].sort((a, b) => dayOf(b) - dayOf(a)).map(({ name }) => name),
    periods: { '1h': sumOf('1h'), '4h': sumOf('4h'), '24h': sumOf('24h') },
  };
}

function liquidated({ quotes }: CmcLiquidatedExchange, period: (typeof PERIODS)[number]): Liquidated {
  const usd = quotes.find(({ symbol }) => symbol === 'USD');
  return {
    long: Number(usd?.[`long_liquidations_${period}`] ?? 0),
    short: Number(usd?.[`short_liquidations_${period}`] ?? 0),
  };
}
