import { followApi } from './follow.ts';

/** A tokenized Real-World Asset tracked by CoinMarketCap. */
export interface RwaAsset {
  symbol: string;
  name: string;
  rank: number | null;
  assetType: string | null;
  usd: number;
  marketCap: number | null;
  volume24h: number | null;
  change24h: number | null;
}

/** plushie-api renews them on its own schedule: asking it often costs nothing. */
const POLL_MS = 60_000;

export function followRwa(onAssets: (assets: RwaAsset[]) => void) {
  followApi('/rwa', parseRwa, onAssets, POLL_MS);
}

/** The valid ones of those received; null if there are none. */
export function parseRwa(value: unknown): RwaAsset[] | null {
  if (!Array.isArray(value)) return null;
  const assets = value.map(parseAsset).filter((asset) => asset !== null);
  return assets.length > 0 ? assets : null;
}

function parseAsset(value: unknown): RwaAsset | null {
  const { symbol, name, rank, assetType, usd, marketCap, volume24h, change24h } = (value ?? {}) as Partial<RwaAsset>;
  if (typeof symbol !== 'string' || typeof name !== 'string' || !Number.isFinite(usd)) return null;
  return {
    symbol,
    name,
    rank: Number.isInteger(rank) ? rank! : null,
    assetType: typeof assetType === 'string' && assetType.trim() ? assetType.trim() : null,
    usd: usd!,
    marketCap: Number.isFinite(marketCap) ? marketCap! : null,
    volume24h: Number.isFinite(volume24h) ? volume24h! : null,
    change24h: Number.isFinite(change24h) ? change24h! : null,
  };
}
