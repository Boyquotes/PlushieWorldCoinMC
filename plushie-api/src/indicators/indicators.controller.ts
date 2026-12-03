import { Controller, Get } from '@nestjs/common';
import type { Indicator, Weight } from './indicator.js';
import { IndicatorsService } from './indicators.service.js';

@Controller('indicators')
export class IndicatorsController {
  constructor(private readonly indicators: IndicatorsService) {}

  /** Those available now. */
  @Get()
  getAll(): Promise<Indicator[]> {
    return this.indicators.getAll();
  }

  /** The coins of the CoinMarketCap 20 index, the heaviest first. */
  @Get('cmc20')
  getCmc20Weights(): Promise<Weight[]> {
    return this.indicators.getCmc20Weights();
  }
}
