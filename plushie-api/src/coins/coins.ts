/** The coins of the game's boxes, with their CoinMarketCap ids. They are all asked for at once. */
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
  HYPE: 32196,
};

export const COIN_IDS = Object.values(COINS);
