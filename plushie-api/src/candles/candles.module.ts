import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { PricesModule } from '../prices/prices.module.js';
import { CandlesController } from './candles.controller.js';
import { CandlesService } from './candles.service.js';

@Module({
  imports: [CoinMarketCapModule, PricesModule],
  controllers: [CandlesController],
  providers: [CandlesService],
})
export class CandlesModule {}
