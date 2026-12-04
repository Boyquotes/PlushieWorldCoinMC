import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { TrendingController } from './trending.controller.js';
import { TrendingService } from './trending.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [TrendingController],
  providers: [TrendingService],
})
export class TrendingModule {}
