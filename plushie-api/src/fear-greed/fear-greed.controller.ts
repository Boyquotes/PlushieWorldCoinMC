import { Controller, Get } from '@nestjs/common';
import { FearGreedService, type FearGreed } from './fear-greed.service.js';

@Controller('fear-and-greed')
export class FearGreedController {
  constructor(private readonly fearGreed: FearGreedService) {}

  @Get()
  get(): Promise<FearGreed> {
    return this.fearGreed.get();
  }
}
