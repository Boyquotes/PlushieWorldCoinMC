import { NotFoundException } from '@nestjs/common';

/** The coins this API knows, with their CoinMarketCap ids. They are all asked for at once. */
export const COINS: Readonly<Record<string, number>> = {
  BTC: 1,
  ETH: 1027,
  SOL: 5426,
  BNB: 1839,
  XRP: 52,
  DOGE: 74,
  ADA: 2010,
  TRX: 1958,
  LINK: 1975,
};

export const COIN_IDS = Object.values(COINS);

/** The CoinMarketCap id of a coin, by its symbol in any case. */
export function coinId(symbol: string): number {
  const key = symbol.toUpperCase();
  if (!Object.hasOwn(COINS, key)) throw new NotFoundException(`Unknown coin: ${key}.`);
  return COINS[key];
}
