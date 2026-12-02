import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { CoinInfoService } from './coin-info.service.js';

@Module({
  imports: [CoinMarketCapModule],
  providers: [CoinInfoService],
  exports: [CoinInfoService],
})
export class CoinInfoModule {}
