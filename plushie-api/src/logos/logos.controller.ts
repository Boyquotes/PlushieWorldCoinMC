import { Controller, Get, Param, StreamableFile } from '@nestjs/common';
import { LogosService } from './logos.service.js';

@Controller('logos')
export class LogosController {
  constructor(private readonly logos: LogosService) {}

  @Get(':coin')
  async getLogo(@Param('coin') coin: string): Promise<StreamableFile> {
    return new StreamableFile(await this.logos.getLogo(coin), { type: 'image/png' });
  }
}
