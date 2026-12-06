import { Module } from '@nestjs/common';
import { CandlesModule } from './candles/candles.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { CexDexModule } from './cex-dex/cex-dex.module.js';
import { ChartsModule } from './charts/charts.module.js';
import { CoinsModule } from './coins/coins.module.js';
import { DexModule } from './dex/dex.module.js';
import { ConfigModule } from './config/config.module.js';
import { FearGreedModule } from './fear-greed/fear-greed.module.js';
import { IndicatorsModule } from './indicators/indicators.module.js';
import { LinksModule } from './links/links.module.js';
import { LiquidationsModule } from './liquidations/liquidations.module.js';
import { LogosModule } from './logos/logos.module.js';
import { MarketModule } from './market/market.module.js';
import { PricesModule } from './prices/prices.module.js';
import { RwaModule } from './rwa/rwa.module.js';
import { StatusModule } from './status/status.module.js';
import { TrendingModule } from './trending/trending.module.js';

@Module({
  imports: [
    ConfigModule,
    CoinsModule,
    PricesModule,
    LinksModule,
    LogosModule,
    ChartsModule,
    FearGreedModule,
    MarketModule,
    IndicatorsModule,
    LiquidationsModule,
    CategoriesModule,
    CexDexModule,
    TrendingModule,
    CandlesModule,
    DexModule,
    RwaModule,
    StatusModule,
  ],
})
export class AppModule {}
