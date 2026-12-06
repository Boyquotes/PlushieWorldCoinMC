// The parts this API reads of CoinMarketCap's answers (https://coinmarketcap.com/api/documentation/).

export interface CmcResponse<T> {
  data: T;
  /** `error_code` is a number or a text, depending on the endpoint. */
  status: { error_code: number | string; error_message: string | null; credit_count: number };
}

/** GET /v3/cryptocurrency/quotes/latest */
export interface CmcQuotedCoin {
  id: number;
  name: string;
  symbol: string;
  /** By market cap; null for the coins that are not ranked. */
  cmc_rank: number | null;
  quote: { symbol: string; price: number | null; percent_change_24h: number | null; last_updated: string }[];
}

/** GET /v1/cryptocurrency/map, for each coin */
export interface CmcListedCoin {
  id: number;
  name: string;
  symbol: string;
  rank: number | null;
}

/** GET /v2/cryptocurrency/info, for each coin */
export interface CmcCoinInfo {
  id: number;
  slug: string;
  /** The address of an image. */
  logo: string;
  urls: Partial<
    Record<'website' | 'twitter' | 'chat' | 'reddit' | 'source_code' | 'technical_doc' | 'explorer', string[]>
  >;
}

/** GET /v3/cryptocurrency/quotes/historical, for each moment of a coin */
export interface CmcPastQuote {
  timestamp: string;
  quote: { USD?: { price: number | null } };
}

/** GET /v3/fear-and-greed/latest */
export interface CmcFearGreed {
  value: number;
  value_classification: string;
}

/** GET /v1/global-metrics/quotes/latest; the dominances are in percent of the whole market. */
export interface CmcGlobalMetrics {
  active_cryptocurrencies: number;
  active_exchanges: number;
  total_crypto_dex_currencies: number;
  btc_dominance: number;
  eth_dominance: number;
  btc_dominance_yesterday: number;
  eth_dominance_yesterday: number;
  quote: {
    USD: {
      total_market_cap: number;
      total_market_cap_yesterday: number;
      total_market_cap_yesterday_percentage_change: number;
      total_volume_24h: number;
      total_volume_24h_yesterday_percentage_change: number;
      altcoin_market_cap: number;
      altcoin_volume_24h: number;
      stablecoin_market_cap: number;
      stablecoin_volume_24h: number;
      defi_market_cap: number;
      defi_volume_24h: number;
      derivatives_volume_24h: number;
      derivatives_24h_percentage_change: number;
    };
  };
}

/** GET /v1/global-metrics/quotes/historical, for each moment */
export interface CmcPastGlobalMetrics {
  timestamp: string;
  btc_dominance: number;
  eth_dominance: number;
  quote: { USD: { total_market_cap: number; total_volume_24h: number; altcoin_market_cap: number } };
}

/** GET /v3/fear-and-greed/historical, for each day */
export interface CmcPastFearGreed {
  /** Seconds since 1970, as a text. */
  timestamp: string;
  value: number;
}

/** GET /v1/altcoin-season-index/latest */
export interface CmcAltcoinSeason {
  altcoin_index: number;
}

/** GET /v1/altcoin-season-index/historical, for each day */
export interface CmcPastAltcoinSeason {
  timestamp: string;
  altcoin_index: number;
}

/** GET /v3/index/cmc20-latest */
export interface CmcIndex {
  value: number;
  value_24h_percentage_change: number;
  /** Each coin's part of the index, in percent. */
  constituents: { id: number; symbol: string; name: string; weight: number }[];
}

/** GET /v3/index/cmc20-historical, for each day */
export interface CmcPastIndex {
  update_time: string;
  value: number;
}

/** GET /v5/exchange/derivatives/list, for each exchange */
export interface CmcDerivativesExchange {
  rank: number;
  quotes: { convert_symbol: string; open_interest: number }[];
}

/** GET /v5/derivatives/liquidations/exchange/list/latest, for each exchange: in US dollars, over 1, 4, and 24 hours until now */
export interface CmcLiquidatedExchange {
  exchange_id: number;
  name: string;
  quotes: ({ symbol: string } & Record<`${'long' | 'short'}_liquidations_${'1h' | '4h' | '24h'}`, number>)[];
}

/** GET /v3/cryptocurrency/listings/latest, for each coin */
export interface CmcListing {
  id: number;
  name: string;
  symbol: string;
  /** The slugs of the categories it is in, and others. */
  tags: string[];
  quote: {
    symbol: string;
    price: number | null;
    percent_change_1h: number | null;
    percent_change_24h: number | null;
    market_cap: number | null;
    cex_volume_24h: number | null;
    dex_volume_24h: number | null;
  }[];
}

/** GET /v1/cryptocurrency/categories, for each category */
export interface CmcCategory {
  id: string;
  name: string;
  num_tokens: number;
  market_cap: number | null;
}

/** GET /v1/key/info */
export interface CmcKeyInfo {
  plan: { credit_limit_monthly: number; credit_limit_monthly_reset_timestamp: string; rate_limit_minute: number };
  usage: { current_month: { credits_used: number } };
}

/** GET /v1/cryptocurrency/trending/latest, /trending/gainers-losers, /trending/most-visited, and /listings/new, for each coin */
export interface CmcTrendingCoin {
  id: number;
  name: string;
  symbol: string;
  cmc_rank: number | null;
  date_added?: string;
  quote: { USD?: { price: number | null; percent_change_24h: number | null } };
}

/** GET /v5/real-world-assets/assets/list, for each tokenized real-world asset. */
export interface CmcRwaQuote {
  symbol?: string;
  convert_symbol?: string;
  average_tokenized_price?: number | null;
  price?: number | null;
  tokenized_market_cap?: number | null;
  market_cap?: number | null;
  tokenized_volume_24h?: number | null;
  volume_24h?: number | null;
  percent_change_24h?: number | null;
}

export interface CmcRwaAsset {
  rwa_id?: number;
  id?: number;
  name: string;
  symbol: string;
  asset_type?: string | null;
  rwa_rank?: number | null;
  rank?: number | null;
  average_tokenized_price?: number | null;
  tokenized_market_cap?: number | null;
  tokenized_volume_24h?: number | null;
  quote?: { USD?: CmcRwaQuote } | CmcRwaQuote[];
  quotes?: CmcRwaQuote[];
}

export type CmcRwaListResponse =
  | CmcRwaAsset[]
  | { rwa_assets?: CmcRwaAsset[]; assets?: CmcRwaAsset[]; list?: CmcRwaAsset[] };

/**
 * GET /v5/cryptocurrency/ohlcv/historical, for each candle, the oldest first: open, high, low, close, volume, market cap,
 * then its start, the times of its high and of its low, and its end (ISO 8601).
 */
export type CmcCandle = [number, number, number, number, number, number, string, string, string, string];

/** POST /v1/dex/tokens/trending/list and /v1/dex/gainer-loser/list, for each token: figures are texts. */
export interface CmcDexToken {
  /** Name and symbol. */
  n: string;
  sym: string;
  /** The chain's name. */
  plt: string;
  /** Its address there. */
  addr: string;
  /** Price, market cap, and liquidity in US dollars. */
  p: string;
  mcap: string;
  liqUsd: string;
  /** Over 24 hours, as a fraction: 0.05 for 5 %. */
  ch24h: string;
}
