import { Module } from '@nestjs/common';
import { CoinsModule } from '../coins/coins.module.js';
import { CoinInfoModule } from '../coin-info/coin-info.module.js';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { LogosController } from './logos.controller.js';
import { LogosService } from './logos.service.js';

@Module({
  imports: [CoinsModule, CoinInfoModule, CoinMarketCapModule],
  controllers: [LogosController],
  providers: [LogosService],
})
export class LogosModule {}
