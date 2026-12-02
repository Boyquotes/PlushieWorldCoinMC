import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CoinInfoService } from '../coin-info/coin-info.service.js';
import { CoinMarketCapClient } from '../coinmarketcap/coinmarketcap.client.js';
import { COIN_IDS, coinId } from '../coins/coins.js';
import { KeptValue } from '../common/kept-value.js';

/** As the coins' infos, which say where the logos are. */
const MAX_AGE_MS = 24 * 3_600_000;

/** The coins' logos, kept here so that the players' browsers only ask this API. */
@Injectable()
export class LogosService {
  /** PNG images, by CoinMarketCap id. */
  private readonly logos: ReadonlyMap<number, KeptValue<Buffer>>;

  constructor(
    private readonly coinInfo: CoinInfoService,
    private readonly coinMarketCap: CoinMarketCapClient
  ) {
    this.logos = new Map(COIN_IDS.map((id) => [id, new KeptValue(`Logo ${id}`, MAX_AGE_MS, () => this.load(id))]));
  }

  async getLogo(symbol: string): Promise<Buffer> {
    const logo = await this.logos.get(coinId(symbol))?.get();
    if (!logo) throw new ServiceUnavailableException('The logo is not available now.');
    return logo;
  }

  private async load(id: number): Promise<Buffer> {
    const info = await this.coinInfo.get(id);
    if (!info) throw new Error('its address is not known now');
    return this.coinMarketCap.logo(info.logo);
  }
}
