import { Controller, Get } from '@nestjs/common';
import { TrendingService, type ListedCoin, type Movers } from './trending.service.js';

@Controller()
export class TrendingController {
  constructor(private readonly trending: TrendingService) {}

  @Get('trending')
  getTrending(): Promise<ListedCoin[]> {
    return this.trending.getTrending();
  }

  @Get('gainers-losers')
  getMovers(): Promise<Movers> {
    return this.trending.getMovers();
  }
}
