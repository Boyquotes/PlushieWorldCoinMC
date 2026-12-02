/** A coin's price, as the game receives it. */
export interface Price {
  id: number;
  symbol: string;
  name: string;
  /** By market cap, 1 for the largest; null if the coin is not ranked. */
  rank: number | null;
  usd: number;
  /** Percent; null if it is not known. */
  change24h: number | null;
  /** When CoinMarketCap computed it. */
  updatedAt: string;
  /** True if it should have been renewed, but CoinMarketCap could not be asked. */
  stale: boolean;
}
