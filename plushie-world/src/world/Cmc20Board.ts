import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import type { Weight } from '../market/cmc20.ts';
import { formatPercent } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CMC20_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, MARGIN, Panel, ROW, WHITE } from './Panel.ts';

const TITLE = { middle: 48, size: 42, height: 88 };
const COLUMNS = 2;
const ROWS = 10;
const COLUMN_GAP = 40;
const SYMBOL_WIDTH = 120;
const PERCENT_WIDTH = 110;
const BAR_HEIGHT = 20;

/** A panel with the coins of the CoinMarketCap 20 index, and the part of each. */
export class Cmc20Board extends Panel {
  private weights: readonly Weight[] | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, CMC20_BOARD);
    language.follow(() => this.draw());
  }

  show(weights: readonly Weight[]) {
    this.weights = weights;
    this.draw();
  }

  protected drawContent() {
    this.write(language.messages.cmc20Weights, this.width / 2, TITLE.middle, TITLE.size, WHITE, 'center', this.width - 2 * MARGIN);
    this.drawLine(TITLE.height);
    if (!this.weights) {
      this.writeMissing(true);
      return;
    }
    const top = TITLE.height + 12;
    const rowHeight = (this.height - FOOTER - top) / ROWS;
    const width = (this.width - 2 * MARGIN - (COLUMNS - 1) * COLUMN_GAP) / COLUMNS;
    const heaviest = this.weights[0].percent;
    this.weights.slice(0, COLUMNS * ROWS).forEach(({ symbol, percent }, index) => {
      const x = MARGIN + Math.floor(index / ROWS) * (width + COLUMN_GAP);
      const middle = top + ((index % ROWS) + 0.5) * rowHeight;
      const bar = { x: x + SYMBOL_WIDTH, y: middle - BAR_HEIGHT / 2, width: width - SYMBOL_WIDTH - PERCENT_WIDTH - 12, height: BAR_HEIGHT };
      this.write(symbol, x, middle, 34, WHITE, 'left', SYMBOL_WIDTH - 12);
      this.fillRounded(bar, ROW);
      this.fillRounded({ ...bar, width: Math.max(4, (bar.width * percent) / heaviest) }, GOLD);
      this.write(formatPercent(percent), x + width, middle, 30, GRAY, 'right', PERCENT_WIDTH);
    });
  }
}
