import { Controller, Get } from '@nestjs/common';
import { MarketService, type Market } from './market.service.js';

@Controller('market')
export class MarketController {
  constructor(private readonly market: MarketService) {}

  @Get()
  get(): Promise<Market> {
    return this.market.get();
  }
}
