import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { CoinsModule } from '../coins/coins.module.js';
import { PriceStream } from './price-stream.js';
import { PricesController } from './prices.controller.js';
import { PricesService } from './prices.service.js';

@Module({
  imports: [CoinsModule, CoinMarketCapModule],
  controllers: [PricesController],
  providers: [PricesService, PriceStream],
  exports: [PricesService],
})
export class PricesModule {}
