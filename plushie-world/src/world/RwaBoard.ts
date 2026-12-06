import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { volumeText } from '../i18n/marketText.ts';
import { formatBigUsd, formatUsd } from '../market/format.ts';
import type { RwaAsset } from '../market/rwa.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { RWA_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, MARGIN, Panel, WHITE } from './Panel.ts';

/** In pixels: the title, then a row for each tokenized real-world asset. */
const TITLE = { middle: 48, size: 42, height: 92 };
const ROWS = 10;
const RANK_WIDTH = 90;
const SYMBOL_WIDTH = 175;
const PRICE_WIDTH = 215;
const STAT_WIDTH = 200;

/** A panel with the top 10 tokenized Real-World Assets (stocks, gold, treasuries, ETFs) on CoinMarketCap. */
export class RwaBoard extends Panel {
  private assets: readonly RwaAsset[] | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, RWA_BOARD);
    language.follow(() => this.draw());
  }

  show(assets: readonly RwaAsset[]) {
    this.assets = assets;
    this.draw();
  }

  protected drawContent() {
    this.write(language.messages.rwa, this.width / 2, TITLE.middle, TITLE.size, GOLD, 'center', this.width - 2 * MARGIN);
    this.drawLine(TITLE.height);
    this.writeNote(`${language.messages.marketCap} · ${volumeText()}`);
    if (!this.assets) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / ROWS;
    this.assets.slice(0, ROWS).forEach((asset, index) => this.drawAsset(asset, TITLE.height + (index + 0.5) * rowHeight));
  }

  private drawAsset({ symbol, name, rank, assetType, usd, marketCap, volume24h, change24h }: RwaAsset, middle: number) {
    const right = this.width - MARGIN;
    if (rank !== null) this.write(`#${rank.toLocaleString(language.locales)}`, MARGIN, middle, 26, GRAY, 'left', RANK_WIDTH - 10);
    const symbolLeft = MARGIN + RANK_WIDTH;
    const typeLabel = formatAssetType(assetType);
    if (typeLabel) {
      this.write(symbol, symbolLeft, middle - 12, 30, WHITE, 'left', SYMBOL_WIDTH - 12);
      this.write(typeLabel, symbolLeft, middle + 16, 19, GOLD, 'left', SYMBOL_WIDTH - 12);
    } else {
      this.write(symbol, symbolLeft, middle, 32, WHITE, 'left', SYMBOL_WIDTH - 12);
    }
    const nameLeft = symbolLeft + SYMBOL_WIDTH;
    const nameWidth = right - STAT_WIDTH - PRICE_WIDTH - nameLeft;
    this.write(name, nameLeft, middle, 26, GRAY, 'left', nameWidth - 12);
    this.write(formatUsd(usd), right - STAT_WIDTH - 14, middle, 30, WHITE, 'right', PRICE_WIDTH - 18);
    if (change24h !== null) {
      this.writeChange(change24h, right, middle, 28, STAT_WIDTH - 8);
    } else if (marketCap !== null && volume24h !== null) {
      this.write(formatBigUsd(marketCap), right, middle - 12, 26, WHITE, 'right', STAT_WIDTH - 8);
      this.write(formatBigUsd(volume24h), right, middle + 15, 20, GRAY, 'right', STAT_WIDTH - 8);
    } else if (marketCap !== null) {
      this.write(formatBigUsd(marketCap), right, middle, 26, WHITE, 'right', STAT_WIDTH - 8);
    } else if (volume24h !== null) {
      this.write(formatBigUsd(volume24h), right, middle, 26, GRAY, 'right', STAT_WIDTH - 8);
    }
  }
}

function formatAssetType(type: string | null): string | null {
  if (!type) return null;
  return type
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
