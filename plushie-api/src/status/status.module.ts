import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { StatusController } from './status.controller.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [StatusController],
})
export class StatusModule {}
