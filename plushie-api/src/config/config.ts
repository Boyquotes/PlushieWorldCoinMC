const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * How old each figure may get before it is asked for again, in milliseconds: those of the basic plan, which a plan's
 * CMC_<PLAN>_REFRESH may change.
 */
export const DEFAULT_REFRESH = {
  prices: 5 * MINUTE_MS,
  market: 30 * MINUTE_MS,
  'fear-greed': HOUR_MS,
  cmc20: HOUR_MS,
  'altcoin-season': HOUR_MS,
  'open-interest': HOUR_MS,
  /** The last 30 days of the indicators. */
  history: 12 * HOUR_MS,
  liquidations: 30 * MINUTE_MS,
  /** The 250 best ranked coins: CEX and DEX volumes, and the categories' coins. */
  listings: HOUR_MS,
  categories: 12 * HOUR_MS,
  rwa: HOUR_MS,
  'chart-24h': 30 * MINUTE_MS,
  'chart-7d': 3 * HOUR_MS,
  'chart-30d': 6 * HOUR_MS,
  'chart-1y': 24 * HOUR_MS,
  'chart-all': 24 * HOUR_MS,
} as const;

/** Not in the basic plan: there only if the plan's CMC_<PLAN>_REFRESH gives them a time. */
export const PLAN_ONLY_REFRESH = ['trending', 'gainers-losers', 'most-visited', 'recently-added', 'candles', 'dex'] as const;

export type Refresh = Record<keyof typeof DEFAULT_REFRESH, number> &
  Partial<Record<(typeof PLAN_ONLY_REFRESH)[number], number>>;

/** The limits of one CoinMarketCap plan, from its CMC_<PLAN>_... variables. */
export interface Plan {
  name: string;
  requestsPerMinute: number;
  creditsPerMonth: number;
  refresh: Refresh;
  /** The symbols of the boxes' coins whose price comes by WebSocket, or ALL; none if empty. */
  streamedCoins: string[];
  /** How many coins other than the boxes' may be asked for in a day: each costs about two credits. */
  searchedCoinsPerDay: number;
  /** The symbols of the boxes' coins that have a chart, or ALL. */
  chartCoins: string[];
  /** How far back charts may go. */
  chartDays: number;
}

export interface Config {
  apiKey: string;
  plan: Plan;
  host: string;
  port: number;
  corsOrigins: string[];
}

/** Injection token of the Config. */
export const CONFIG = Symbol('CONFIG');

type Env = Record<string, string | undefined>;

/** Reads the environment; throws with the variable's name if one is missing or wrong. */
export function readConfig(env: Env): Config {
  return {
    apiKey: readText(env, 'CMC_API_KEY'),
    plan: readPlan(env),
    host: readText(env, 'HOST'),
    port: readPositiveInteger(env, 'PORT'),
    corsOrigins: readList(env, 'CORS_ORIGINS'),
  };
}

function readPlan(env: Env): Plan {
  const name = readText(env, 'CMC_PLAN').toLowerCase();
  const prefix = `CMC_${name.toUpperCase()}`;
  return {
    name,
    requestsPerMinute: readPositiveInteger(env, `${prefix}_REQUESTS_PER_MINUTE`),
    creditsPerMonth: readPositiveInteger(env, `${prefix}_CREDITS_PER_MONTH`),
    refresh: readRefresh(env, `${prefix}_REFRESH`),
    streamedCoins: readOptionalList(env, `${prefix}_STREAMED_COINS`).map((symbol) => symbol.toUpperCase()),
    searchedCoinsPerDay: readPositiveInteger(env, `${prefix}_SEARCHED_COINS_PER_DAY`),
    chartCoins: readList(env, `${prefix}_CHART_COINS`).map((symbol) => symbol.toUpperCase()),
    chartDays: readPositiveInteger(env, `${prefix}_CHART_DAYS`),
  };
}

function readText(env: Env, name: string): string {
  const value = env[name]?.trim();
  if (!value) throw new Error(`${name} is missing: see .env.example.`);
  return value;
}

/** Separated by commas. */
function readList(env: Env, name: string): string[] {
  return splitList(readText(env, name));
}

/** Empty if it is not there. */
function readOptionalList(env: Env, name: string): string[] {
  return splitList(env[name] ?? '');
}

function splitList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const UNITS_MS: Readonly<Record<string, number>> = { s: 1000, m: MINUTE_MS, h: HOUR_MS };

/** `prices=15s, market=5m, history=1h`: each name of DEFAULT_REFRESH or PLAN_ONLY_REFRESH at most once; the others keep their default. */
function readRefresh(env: Env, name: string): Refresh {
  const refresh: Refresh = { ...DEFAULT_REFRESH };
  const names = [...Object.keys(DEFAULT_REFRESH), ...PLAN_ONLY_REFRESH];
  for (const item of readOptionalList(env, name)) {
    const match = /^([a-z0-9-]+)\s*=\s*(\d+)\s*([smh])$/.exec(item);
    if (!match || !names.includes(match[1]) || Number(match[2]) === 0) {
      throw new Error(`${name}: "${item}" should be one of ${names.join(', ')}, then = and a time such as 15s, 5m, or 1h.`);
    }
    refresh[match[1] as keyof Refresh] = Number(match[2]) * UNITS_MS[match[3]];
  }
  return refresh;
}

function readPositiveInteger(env: Env, name: string): number {
  const value = Number(readText(env, name));
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a whole number above 0.`);
  return value;
}
