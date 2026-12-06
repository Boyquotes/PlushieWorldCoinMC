import { Controller, Get } from '@nestjs/common';
import { RwaService, type RwaAsset } from './rwa.service.js';

@Controller('rwa')
export class RwaController {
  constructor(private readonly rwa: RwaService) {}

  @Get()
  getAssets(): Promise<RwaAsset[]> {
    return this.rwa.getAssets();
  }
}
