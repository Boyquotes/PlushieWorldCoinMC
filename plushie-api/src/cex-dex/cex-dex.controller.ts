import { Controller, Get } from '@nestjs/common';
import { CexDexService, type CexDex } from './cex-dex.service.js';

@Controller('cex-dex')
export class CexDexController {
  constructor(private readonly cexDex: CexDexService) {}

  @Get()
  get(): Promise<CexDex> {
    return this.cexDex.get();
  }
}
