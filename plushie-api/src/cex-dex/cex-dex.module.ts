import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module.js';
import { CexDexController } from './cex-dex.controller.js';
import { CexDexService } from './cex-dex.service.js';

@Module({
  imports: [ListingsModule],
  controllers: [CexDexController],
  providers: [CexDexService],
})
export class CexDexModule {}
