import { Module } from '@nestjs/common';
import { CoinInfoModule } from '../coin-info/coin-info.module.js';
import { LinksController } from './links.controller.js';
import { LinksService } from './links.service.js';

@Module({
  imports: [CoinInfoModule],
  controllers: [LinksController],
  providers: [LinksService],
})
export class LinksModule {}
