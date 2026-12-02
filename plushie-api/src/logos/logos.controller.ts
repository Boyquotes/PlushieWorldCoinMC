import { Controller, Get, Header, Param, StreamableFile } from '@nestjs/common';
import { LogosService } from './logos.service.js';

@Controller('logos')
export class LogosController {
  constructor(private readonly logos: LogosService) {}

  @Get(':symbol')
  @Header('Cache-Control', 'public, max-age=3600')
  async getLogo(@Param('symbol') symbol: string): Promise<StreamableFile> {
    return new StreamableFile(await this.logos.getLogo(symbol), { type: 'image/png' });
  }
}
