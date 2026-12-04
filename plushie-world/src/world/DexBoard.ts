import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import type { DexLists, DexToken } from '../market/dex.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { DEX_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, GREEN, GRID, MARGIN, Panel, WHITE } from './Panel.ts';

/** In pixels: a column for each list, its title on top. */
const TITLE = { middle: 48, size: 40, height: 92 };
const ROWS = 10;
const COLUMN_GAP = 48;
const SYMBOL_WIDTH = 180;
const CHANGE_WIDTH = 170;

/** A panel with two of CoinMarketCap's DEX lists: the tokens trending, and those that rose the most over 24 hours. */
export class DexBoard extends Panel {
  private lists: DexLists | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, DEX_BOARD);
    language.follow(() => this.draw());
  }

  show(lists: DexLists) {
    this.lists = lists;
    this.draw();
  }

  protected drawContent() {
    const { dexTrending, dexGainers } = language.messages;
    const columnWidth = (this.width - 2 * MARGIN - COLUMN_GAP) / 2;
    const lefts = [MARGIN, MARGIN + columnWidth + COLUMN_GAP];
    this.write(dexTrending, lefts[0], TITLE.middle, TITLE.size, GOLD, 'left', columnWidth);
    this.write(dexGainers, lefts[1], TITLE.middle, TITLE.size, GREEN, 'left', columnWidth);
    this.drawLine(TITLE.height);
    this.context.fillStyle = GRID;
    this.context.fillRect(this.width / 2 - 1, TITLE.height + 16, 2, this.height - FOOTER - TITLE.height - 32);
    this.writeNote(periodText('24h'));
    if (!this.lists) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / ROWS;
    [this.lists.trending, this.lists.gainers].forEach((tokens, column) =>
      tokens.slice(0, ROWS).forEach((token, index) => this.drawToken(token, lefts[column], columnWidth, TITLE.height + (index + 0.5) * rowHeight))
    );
  }

  /** Its symbol, and its chain below it, small. */
  private drawToken({ symbol, chain, change24h }: DexToken, left: number, width: number, middle: number) {
    const right = left + width;
    const textWidth = width - CHANGE_WIDTH - 12;
    this.write(symbol, left, middle - 13, 30, WHITE, 'left', Math.min(SYMBOL_WIDTH * 2, textWidth));
    this.write(chain, left, middle + 19, 22, GRAY, 'left', textWidth);
    this.writeChange(change24h, right, middle, 30, CHANGE_WIDTH - 8);
  }
}
