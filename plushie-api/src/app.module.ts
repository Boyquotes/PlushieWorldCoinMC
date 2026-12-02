import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { LinksModule } from './links/links.module.js';
import { LogosModule } from './logos/logos.module.js';
import { PricesModule } from './prices/prices.module.js';
import { StatusModule } from './status/status.module.js';

@Module({ imports: [ConfigModule, PricesModule, LinksModule, LogosModule, StatusModule] })
export class AppModule {}
