import type { CmcGlobalMetrics, CmcListing, CmcPastGlobalMetrics } from '../coinmarketcap/coinmarketcap.types.js';
import { usdOf } from '../listings/listings.service.js';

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

const BITCOIN_ID = 1;
const ETHEREUM_ID = 1027;

/** How TOTAL, TOTAL2, and TOTAL3 changed over the last hour, in percent, from these coins: each is the sum of its coins' values. */
export function hourChanges(listings: readonly CmcListing[]): { total: number; total2: number; total3: number } {
  const sums = { total: { now: 0, before: 0 }, total2: { now: 0, before: 0 }, total3: { now: 0, before: 0 } };
  for (const listing of listings) {
    const usd = usdOf(listing);
    const now = usd?.market_cap;
    const change = usd?.percent_change_1h;
    if (!Number.isFinite(now) || !Number.isFinite(change) || now! <= 0 || change! <= -100) continue;
    const before = now! / (1 + change! / 100);
    const totals = [sums.total];
    if (listing.id !== BITCOIN_ID) totals.push(sums.total2);
    if (listing.id !== BITCOIN_ID && listing.id !== ETHEREUM_ID) totals.push(sums.total3);
    for (const sum of totals) {
      sum.now += now!;
      sum.before += before;
    }
  }
  const changeOf = ({ now, before }: { now: number; before: number }) => changePercent(before, now);
  return { total: changeOf(sums.total), total2: changeOf(sums.total2), total3: changeOf(sums.total3) };
}
