import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import { formatUsd } from '../market/format.ts';
import type { ListedCoin, Movers } from '../market/trending.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { MOVERS_BOARD } from './layout.ts';
import { FOOTER, GRAY, GREEN, GRID, MARGIN, Panel, RED, WHITE } from './Panel.ts';

/** In pixels: a column for each list, its title on top. */
const TITLE = { middle: 48, size: 44, height: 92 };
const ROWS = 10;
const COLUMN_GAP = 48;
const SYMBOL_WIDTH = 150;
const CHANGE_WIDTH = 170;

/** A panel with the 10 coins that rose the most over 24 hours, and the 10 that fell the most, among the 500 best ranked. */
export class MoversBoard extends Panel {
  private movers: Movers | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, MOVERS_BOARD);
    language.follow(() => this.draw());
  }

  show(movers: Movers) {
    this.movers = movers;
    this.draw();
  }

  protected drawContent() {
    const { gainers, losers } = language.messages;
    const columnWidth = (this.width - 2 * MARGIN - COLUMN_GAP) / 2;
    const lefts = [MARGIN, MARGIN + columnWidth + COLUMN_GAP];
    this.write(gainers, lefts[0], TITLE.middle, TITLE.size, GREEN, 'left', columnWidth);
    this.write(losers, lefts[1], TITLE.middle, TITLE.size, RED, 'left', columnWidth);
    this.drawLine(TITLE.height);
    this.context.fillStyle = GRID;
    this.context.fillRect(this.width / 2 - 1, TITLE.height + 16, 2, this.height - FOOTER - TITLE.height - 32);
    this.writeNote(periodText('24h'));
    if (!this.movers) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / ROWS;
    [this.movers.gainers, this.movers.losers].forEach((coins, column) =>
      coins.slice(0, ROWS).forEach((coin, index) => this.drawCoin(coin, lefts[column], columnWidth, TITLE.height + (index + 0.5) * rowHeight))
    );
  }

  private drawCoin({ symbol, usd, change24h }: ListedCoin, left: number, width: number, middle: number) {
    const right = left + width;
    this.write(symbol, left, middle, 32, WHITE, 'left', SYMBOL_WIDTH - 12);
    this.write(formatUsd(usd), right - CHANGE_WIDTH - 12, middle, 28, GRAY, 'right', width - SYMBOL_WIDTH - CHANGE_WIDTH - 12);
    this.writeChange(change24h, right, middle, 30, CHANGE_WIDTH - 8);
  }
}
