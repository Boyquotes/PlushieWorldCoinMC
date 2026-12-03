import { Controller, Get } from '@nestjs/common';
import { LiquidationsService, type Liquidations } from './liquidations.service.js';

@Controller('liquidations')
export class LiquidationsController {
  constructor(private readonly liquidations: LiquidationsService) {}

  @Get()
  get(): Promise<Liquidations> {
    return this.liquidations.get();
  }
}
