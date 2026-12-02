/** A coin's price, as the game receives it. */
export interface Price {
  symbol: string;
  name: string;
  usd: number;
  /** Percent. */
  change24h: number;
  /** When CoinMarketCap computed it. */
  updatedAt: string;
  /** True if it should have been renewed, but CoinMarketCap could not be asked. */
  stale: boolean;
}
