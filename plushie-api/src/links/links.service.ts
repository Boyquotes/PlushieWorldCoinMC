import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinInfoService } from '../coin-info/coin-info.service.js';
import { CoinsService } from '../coins/coins.service.js';
import { toLinks, type Link } from './link.js';

@Injectable()
export class LinksService {
  constructor(
    private readonly coins: CoinsService,
    private readonly coinInfo: CoinInfoService
  ) {}

  /** `coin`: a symbol or an id (CoinsService). */
  async getLinks(coin: string): Promise<Link[]> {
    const info = await this.coinInfo.get(await this.coins.resolve(coin));
    if (!info) throw new ServiceUnavailableException('The links are not available now.');
    return toLinks(info);
  }
}
