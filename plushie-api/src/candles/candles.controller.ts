import { Controller, Get } from '@nestjs/common';
import { CandlesService, type Candles } from './candles.service.js';

@Controller('candles')
export class CandlesController {
  constructor(private readonly candles: CandlesService) {}

  @Get()
  get(): Promise<Candles> {
    return this.candles.get();
  }
}
