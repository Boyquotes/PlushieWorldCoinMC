import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { FearGreedModule } from '../fear-greed/fear-greed.module.js';
import { ListingsModule } from '../listings/listings.module.js';
import { MarketModule } from '../market/market.module.js';
import { IndicatorsController } from './indicators.controller.js';
import { IndicatorsService } from './indicators.service.js';

@Module({
  imports: [CoinMarketCapModule, MarketModule, FearGreedModule, ListingsModule],
  controllers: [IndicatorsController],
  providers: [IndicatorsService],
})
export class IndicatorsModule {}
