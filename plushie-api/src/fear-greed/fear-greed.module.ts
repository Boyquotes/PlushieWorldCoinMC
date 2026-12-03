import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { FearGreedController } from './fear-greed.controller.js';
import { FearGreedService } from './fear-greed.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [FearGreedController],
  providers: [FearGreedService],
  exports: [FearGreedService],
})
export class FearGreedModule {}
