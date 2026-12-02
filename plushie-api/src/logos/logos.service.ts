import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinInfoService } from '../coin-info/coin-info.service.js';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { CoinsService } from '../coins/coins.service.js';
import { KeptValue } from '../common/kept-value.js';

/** As the coins' infos, which say where the logos are. */
const MAX_AGE_MS = 24 * 3_600_000;

/** The coins' logos, kept here so that the players' browsers only ask this API. */
@Injectable()
export class LogosService {
  /** PNG images, by CoinMarketCap id. */
  private readonly logos = new Map<number, KeptValue<Buffer>>();

  constructor(
    private readonly coins: CoinsService,
    private readonly coinInfo: CoinInfoService,
    private readonly coinMarketCap: CoinMarketCapClient
  ) {}

  /** `coin`: a symbol or an id (CoinsService). */
  async getLogo(coin: string): Promise<Buffer> {
    const id = await this.coins.resolve(coin);
    const kept = this.logos.get(id) ?? new KeptValue(`Logo ${id}`, MAX_AGE_MS, () => this.load(id));
    this.logos.set(id, kept);
    const logo = await kept.get();
    if (!logo) throw new ServiceUnavailableException('The logo is not available now.');
    return logo;
  }

  private async load(id: number): Promise<Buffer> {
    const info = await this.coinInfo.get(id);
    if (!info) throw new Error('its address is not known now');
    return this.coinMarketCap.logo(info.logo);
  }
}
