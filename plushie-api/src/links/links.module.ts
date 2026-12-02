import { Module } from '@nestjs/common';
import { CoinsModule } from '../coins/coins.module.js';
import { CoinInfoModule } from '../coin-info/coin-info.module.js';
import { LinksController } from './links.controller.js';
import { LinksService } from './links.service.js';

@Module({
  imports: [CoinsModule, CoinInfoModule],
  controllers: [LinksController],
  providers: [LinksService],
})
export class LinksModule {}
