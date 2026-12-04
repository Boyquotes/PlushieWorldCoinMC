import { Controller, Get } from '@nestjs/common';
import { DexService, type DexLists } from './dex.service.js';

@Controller('dex')
export class DexController {
  constructor(private readonly dex: DexService) {}

  @Get()
  get(): Promise<DexLists> {
    return this.dex.get();
  }
}
