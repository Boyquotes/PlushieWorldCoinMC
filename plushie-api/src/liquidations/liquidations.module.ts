import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { LiquidationsController } from './liquidations.controller.js';
import { LiquidationsService } from './liquidations.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [LiquidationsController],
  providers: [LiquidationsService],
})
export class LiquidationsModule {}
