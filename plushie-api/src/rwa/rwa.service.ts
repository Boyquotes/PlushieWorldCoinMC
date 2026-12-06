import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import type { CmcRwaAsset, CmcRwaQuote } from '../coinmarketcap/coinmarketcap.types.js';
import { KeptValue } from '../common/kept-value.js';
import { CONFIG, type Config } from '../config/config.js';

/** Shown on the RWA panel. */
const COUNT = 10;
/** Ask for more so 10 with prices remain. */
const ASKED = 40;

/** A tokenized Real-World Asset, as the game receives it. */
export interface RwaAsset {
  symbol: string;
  name: string;
  /** RWA ecosystem rank; null if not ranked. */
  rank: number | null;
  /** e.g. stock, commodity, government_security, etf, currency, real_estate. */
  assetType: string | null;
  usd: number;
  marketCap: number | null;
  volume24h: number | null;
  /** Percent over 24 hours; null if not known. */
  change24h: number | null;
}

/** The top tokenized Real-World Assets on CoinMarketCap (available from Basic plan up). */
@Injectable()
export class RwaService {
  private readonly kept: KeptValue<RwaAsset[]>;

  /** One credit each time. */
  constructor(coinMarketCap: CoinMarketCapClient, @Inject(CONFIG) { plan }: Config) {
    this.kept = new KeptValue('RWA assets', plan.refresh.rwa, async () => {
      const assets = toRwaAssets(await coinMarketCap.rwaAssets(ASKED)).slice(0, COUNT);
      if (assets.length === 0) throw new Error('No RWA asset in the answer');
      return assets;
    });
  }

  async getAssets(): Promise<RwaAsset[]> {
    const assets = await this.kept.get();
    if (!assets) throw new ServiceUnavailableException('RWA assets are not available now.');
    return assets;
  }
}

export function toRwaAssets(assets: readonly CmcRwaAsset[]): RwaAsset[] {
  return assets.flatMap((asset) => {
    const quote = usdQuoteOf(asset);
    const usd = quote?.average_tokenized_price ?? quote?.price ?? asset.average_tokenized_price;
    if (typeof usd !== 'number' || !Number.isFinite(usd)) return [];
    const rank = asset.rwa_rank ?? asset.rank ?? null;
    const marketCap = quote?.tokenized_market_cap ?? quote?.market_cap ?? asset.tokenized_market_cap ?? null;
    const volume24h = quote?.tokenized_volume_24h ?? quote?.volume_24h ?? asset.tokenized_volume_24h ?? null;
    const change24h = quote?.percent_change_24h ?? null;
    return [
      {
        symbol: asset.symbol,
        name: asset.name,
        rank: typeof rank === 'number' && Number.isInteger(rank) ? rank : null,
        assetType: typeof asset.asset_type === 'string' && asset.asset_type.trim() ? asset.asset_type.trim() : null,
        usd,
        marketCap: typeof marketCap === 'number' && Number.isFinite(marketCap) ? marketCap : null,
        volume24h: typeof volume24h === 'number' && Number.isFinite(volume24h) ? volume24h : null,
        change24h: typeof change24h === 'number' && Number.isFinite(change24h) ? change24h : null,
      },
    ];
  });
}

function usdQuoteOf({ quote, quotes }: CmcRwaAsset): CmcRwaQuote | null {
  if (Array.isArray(quotes)) {
    return quotes.find((item) => item.convert_symbol === 'USD' || item.symbol === 'USD') ?? quotes[0] ?? null;
  }
  if (Array.isArray(quote)) {
    return quote.find((item) => item.convert_symbol === 'USD' || item.symbol === 'USD') ?? quote[0] ?? null;
  }
  return quote?.USD ?? null;
}
