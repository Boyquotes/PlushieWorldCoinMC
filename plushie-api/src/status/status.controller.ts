import { Controller, Get } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';

/** The plan in use, and what is left of it. */
@Controller('status')
export class StatusController {
  constructor(private readonly coinMarketCap: CoinMarketCapClient) {}

  @Get()
  getStatus() {
    const { plan, requestsLeftThisMinute, creditsLeftThisMonth } = this.coinMarketCap.budget;
    return { plan, requestsLeftThisMinute, creditsLeftThisMonth };
  }
}
