/** The limits of one CoinMarketCap plan, from its CMC_<PLAN>_... variables. */
export interface Plan {
  name: string;
  requestsPerMinute: number;
  creditsPerMonth: number;
  /** How old a price may get before it is asked for again. */
  priceRefreshSeconds: number;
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
    priceRefreshSeconds: readPositiveInteger(env, `${prefix}_PRICE_REFRESH_SECONDS`),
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
  return readText(env, name)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function readPositiveInteger(env: Env, name: string): number {
  const value = Number(readText(env, name));
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a whole number above 0.`);
  return value;
}
