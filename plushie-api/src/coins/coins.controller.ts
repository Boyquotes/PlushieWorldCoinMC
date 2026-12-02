import { Controller, Get, Query } from '@nestjs/common';
import { CoinsService } from './coins.service.js';
import type { CoinSummary } from './search.js';

@Controller('coins')
export class CoinsController {
  constructor(private readonly coins: CoinsService) {}

  /** Those found with this text, or else the best ranked. */
  @Get()
  find(@Query('search') text?: string | string[]): Promise<CoinSummary[]> {
    return this.coins.find(typeof text === 'string' ? text : '');
  }
}
