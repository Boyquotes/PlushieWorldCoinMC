import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { MarketController } from './market.controller.js';
import { MarketService } from './market.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [MarketController],
  providers: [MarketService],
  exports: [MarketService],
})
export class MarketModule {}
