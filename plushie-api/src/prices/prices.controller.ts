import { Controller, Get, Param } from '@nestjs/common';
import type { Price } from './price.js';
import { PricesService } from './prices.service.js';

@Controller('prices')
export class PricesController {
  constructor(private readonly prices: PricesService) {}

  @Get(':symbol')
  getPrice(@Param('symbol') symbol: string): Promise<Price> {
    return this.prices.getPrice(symbol);
  }
}
