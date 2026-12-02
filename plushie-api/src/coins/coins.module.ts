import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { CoinsController } from './coins.controller.js';
import { CoinsService } from './coins.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [CoinsController],
  providers: [CoinsService],
  exports: [CoinsService],
})
export class CoinsModule {}
