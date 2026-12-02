import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinInfoService } from '../coin-info/coin-info.service.js';
import { coinId } from '../coins/coins.js';
import { toLinks, type Link } from './link.js';

@Injectable()
export class LinksService {
  constructor(private readonly coinInfo: CoinInfoService) {}

  async getLinks(symbol: string): Promise<Link[]> {
    const info = await this.coinInfo.get(coinId(symbol));
    if (!info) throw new ServiceUnavailableException('The links are not available now.');
    return toLinks(info);
  }
}
