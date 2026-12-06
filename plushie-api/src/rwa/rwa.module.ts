import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { RwaController } from './rwa.controller.js';
import { RwaService } from './rwa.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [RwaController],
  providers: [RwaService],
})
export class RwaModule {}
