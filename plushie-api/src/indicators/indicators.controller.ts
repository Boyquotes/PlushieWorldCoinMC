import { Controller, Get } from '@nestjs/common';
import type { Indicator } from './indicator.js';
import { IndicatorsService } from './indicators.service.js';

@Controller('indicators')
export class IndicatorsController {
  constructor(private readonly indicators: IndicatorsService) {}

  /** Those available now. */
  @Get()
  getAll(): Promise<Indicator[]> {
    return this.indicators.getAll();
  }
}
