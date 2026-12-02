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

/** GET /v1/key/info */
export interface CmcKeyInfo {
  plan: { credit_limit_monthly: number; rate_limit_minute: number };
  usage: { current_month: { credits_used: number } };
}
