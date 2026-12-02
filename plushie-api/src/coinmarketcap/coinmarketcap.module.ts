import { Module } from '@nestjs/common';
import { CoinMarketCapClient } from './coinmarketcap.client.js';

@Module({
  providers: [CoinMarketCapClient],
  exports: [CoinMarketCapClient],
})
export class CoinMarketCapModule {}
