import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { LinksController } from './links.controller.js';
import { LinksService } from './links.service.js';

@Module({
  imports: [CoinMarketCapModule],
  controllers: [LinksController],
  providers: [LinksService],
})
export class LinksModule {}
