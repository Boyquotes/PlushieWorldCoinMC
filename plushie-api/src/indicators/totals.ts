import type { CmcGlobalMetrics, CmcPastGlobalMetrics } from '../coinmarketcap/coinmarketcap.types.js';

/** The whole market's value at one moment, in US dollars, and the parts of it that are Bitcoin and Ethereum, in percent. */
export interface MarketMoment {
  total: number;
  btcDominance: number;
  ethDominance: number;
}

export const momentNow = ({ quote, btc_dominance, eth_dominance }: CmcGlobalMetrics): MarketMoment => ({
  total: quote.USD.total_market_cap,
  btcDominance: btc_dominance,
  ethDominance: eth_dominance,
});

export const momentYesterday = (metrics: CmcGlobalMetrics): MarketMoment => ({
  total: metrics.quote.USD.total_market_cap_yesterday,
  btcDominance: metrics.btc_dominance_yesterday,
  ethDominance: metrics.eth_dominance_yesterday,
});

export const pastMoment = ({ quote, btc_dominance, eth_dominance }: CmcPastGlobalMetrics): MarketMoment => ({
  total: quote.USD.total_market_cap,
  btcDominance: btc_dominance,
  ethDominance: eth_dominance,
});

/** All the coins but Bitcoin. */
export const total2 = ({ total, btcDominance }: MarketMoment) => total * (1 - btcDominance / 100);

/** All the coins but Bitcoin and Ethereum. */
export const total3 = ({ total, btcDominance, ethDominance }: MarketMoment) =>
  total * (1 - (btcDominance + ethDominance) / 100);

export const changePercent = (from: number, to: number) => (to / from - 1) * 100;
