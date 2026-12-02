import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { PricesModule } from '../prices/prices.module.js';
import { ChartsController } from './charts.controller.js';
import { ChartsService } from './charts.service.js';

@Module({
  imports: [CoinMarketCapModule, PricesModule],
  controllers: [ChartsController],
  providers: [ChartsService],
})
export class ChartsModule {}
