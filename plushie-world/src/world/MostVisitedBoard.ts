import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import { formatUsd } from '../market/format.ts';
import type { ListedCoin } from '../market/trending.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { MOST_VISITED_BOARD } from './layout.ts';
import { FOOTER, GRAY, MARGIN, Panel, WHITE } from './Panel.ts';

/** In pixels: the title, then a row for each coin. */
const TITLE = { middle: 48, size: 44, height: 92 };
const ROWS = 10;
const RANK_WIDTH = 110;
const SYMBOL_WIDTH = 170;
const PRICE_WIDTH = 220;
const CHANGE_WIDTH = 170;

/** A panel with the 10 most visited coins on CoinMarketCap over 24 hours. */
export class MostVisitedBoard extends Panel {
  private coins: readonly ListedCoin[] | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, MOST_VISITED_BOARD);
    language.follow(() => this.draw());
  }

  show(coins: readonly ListedCoin[]) {
    this.coins = coins;
    this.draw();
  }

  protected drawContent() {
    this.write(language.messages.mostVisited, this.width / 2, TITLE.middle, TITLE.size, WHITE, 'center', this.width - 2 * MARGIN);
    this.drawLine(TITLE.height);
    this.writeNote(periodText('24h'));
    if (!this.coins) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / ROWS;
    this.coins.slice(0, ROWS).forEach((coin, index) => this.drawCoin(coin, TITLE.height + (index + 0.5) * rowHeight));
  }

  private drawCoin({ symbol, name, rank, usd, change24h }: ListedCoin, middle: number) {
    const right = this.width - MARGIN;
    if (rank !== null) this.write(`#${rank.toLocaleString(language.locales)}`, MARGIN, middle, 26, GRAY, 'left', RANK_WIDTH - 12);
    const symbolLeft = MARGIN + RANK_WIDTH;
    this.write(symbol, symbolLeft, middle, 34, WHITE, 'left', SYMBOL_WIDTH - 12);
    const nameWidth = right - CHANGE_WIDTH - PRICE_WIDTH - symbolLeft - SYMBOL_WIDTH;
    this.write(name, symbolLeft + SYMBOL_WIDTH, middle, 26, GRAY, 'left', nameWidth - 12);
    this.write(formatUsd(usd), right - CHANGE_WIDTH - 12, middle, 32, WHITE, 'right', PRICE_WIDTH - 20);
    this.writeChange(change24h, right, middle, 30, CHANGE_WIDTH - 8);
  }
}
