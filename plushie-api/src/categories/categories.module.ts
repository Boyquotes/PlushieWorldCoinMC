import { Module } from '@nestjs/common';
import { CoinMarketCapModule } from '../coinmarketcap/coinmarketcap.module.js';
import { ListingsModule } from '../listings/listings.module.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';

@Module({
  imports: [CoinMarketCapModule, ListingsModule],
  controllers: [CategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
