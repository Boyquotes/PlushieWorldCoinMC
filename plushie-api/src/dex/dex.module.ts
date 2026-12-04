import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { DexController } from './dex.controller.js';
import { DexService } from './dex.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [DexController],
  providers: [DexService],
})
export class DexModule {}
