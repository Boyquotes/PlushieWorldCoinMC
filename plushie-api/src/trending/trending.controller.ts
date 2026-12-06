import { Controller, Get } from '@nestjs/common';
import { TrendingService, type ListedCoin, type Movers, type NewCoin } from './trending.service.js';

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

  @Get('most-visited')
  getMostVisited(): Promise<ListedCoin[]> {
    return this.trending.getMostVisited();
  }

  @Get('recently-added')
  getRecentlyAdded(): Promise<NewCoin[]> {
    return this.trending.getRecentlyAdded();
  }
}
