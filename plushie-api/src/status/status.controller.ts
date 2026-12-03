import { Controller, Get } from '@nestjs/common';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';

/** The plan in use, and what is left of it. */
@Controller('status')
export class StatusController {
  constructor(private readonly coinMarketCap: CoinMarketCapClient) {}

  @Get()
  async getStatus() {
    // Else it would say that nothing was spent, just after a start.
    await this.coinMarketCap.syncUsage();
    const { plan, requestsLeftThisMinute, creditsLeftThisMonth, creditsResetAt } = this.coinMarketCap.budget;
    return { plan, requestsLeftThisMinute, creditsLeftThisMonth, creditsResetAt };
  }
}
