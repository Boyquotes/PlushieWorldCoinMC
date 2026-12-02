import { Module } from '@nestjs/common';
import { CoinInfoModule } from '../coin-info/coin-info.module.js';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { LogosController } from './logos.controller.js';
import { LogosService } from './logos.service.js';

@Module({
  imports: [CoinInfoModule, CoinMarketCapModule],
  controllers: [LogosController],
  providers: [LogosService],
})
export class LogosModule {}
