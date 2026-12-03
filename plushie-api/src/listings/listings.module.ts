import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { ListingsService } from './listings.service.js';

@Module({
  imports: [CoinMarketCapModule],
  providers: [ListingsService],
  exports: [ListingsService],
})
export class ListingsModule {}
