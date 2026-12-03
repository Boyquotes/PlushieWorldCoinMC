import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import { formatBigUsd, formatWholePercent } from '../market/format.ts';
import { LIQUIDATION_GROUPS, LIQUIDATION_PERIODS, type Liquidated, type LiquidationPeriod, type Liquidations } from '../market/liquidations.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { LIQUIDATION_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, GREEN, MARGIN, Panel, RED, WHITE, type Area } from './Panel.ts';

/** In pixels: the title, then one row for each group, with a column for each period. */
const TITLE = { middle: 48, size: 46, height: 88 };
const COLUMN_GAP = 24;
const BAR_HEIGHT = 14;

/** A panel with what was liquidated over 1, 4, and 24 hours: in all, on CEXs, and on DEXs. */
export class LiquidationBoard extends Panel {
  private liquidations: Liquidations | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, LIQUIDATION_BOARD);
    language.follow(() => this.draw());
  }

  show(liquidations: Liquidations) {
    this.liquidations = liquidations;
    this.draw();
  }

  protected drawContent() {
    const { messages } = language;
    this.write(messages.liquidations, this.width / 2, TITLE.middle, TITLE.size, WHITE, 'center', this.width - 2 * MARGIN);
    this.drawLine(TITLE.height);
    const { liquidations } = this;
    if (!liquidations) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / LIQUIDATION_GROUPS.length;
    LIQUIDATION_GROUPS.forEach((group, index) => {
      const top = TITLE.height + index * rowHeight;
      this.drawGroup(group, liquidations, top);
      this.drawLine(top + rowHeight);
    });
    this.drawLegend();
  }

  /** In the colors of the bars. */
  private drawLegend() {
    const { longs, shorts } = language.messages;
    const y = this.height - FOOTER / 2;
    this.write(`● ${longs}`, this.width - MARGIN - 180, y, 26, RED, 'right', 220);
    this.write(`● ${shorts}`, this.width - MARGIN, y, 26, GREEN, 'right', 160);
  }

  private drawGroup(group: (typeof LIQUIDATION_GROUPS)[number], liquidations: Liquidations, top: number) {
    const { exchanges, periods } = liquidations[group];
    const isTotal = group === 'total';
    const name = isTotal ? language.messages.total : group.toUpperCase();
    this.write(name, MARGIN, top + 34, 38, GOLD, 'left', 220);
    // The total has those of the two others.
    if (!isTotal) {
      const names = exchanges.join(', ');
      this.write(names, this.width - MARGIN, top + 34, 26, GRAY, 'right', this.width - 2 * MARGIN - 240);
    }
    const width = (this.width - 2 * MARGIN - (LIQUIDATION_PERIODS.length - 1) * COLUMN_GAP) / LIQUIDATION_PERIODS.length;
    LIQUIDATION_PERIODS.forEach((period, index) => {
      const area = { x: MARGIN + index * (width + COLUMN_GAP), y: top + 62, width, height: 0 };
      const all = sumOf(liquidations.total.periods[period]);
      this.drawPeriod(period, periods[period], isTotal ? null : all, area);
    });
  }

  /** `all`: what it is a part of, if it is. */
  private drawPeriod(period: LiquidationPeriod, liquidated: Liquidated, all: number | null, { x, y, width }: Area) {
    const sum = sumOf(liquidated);
    this.write(periodText(period), x, y + 16, 26, GRAY, 'left', width / 2);
    if (all) this.write(formatWholePercent((sum / all) * 100), x + width, y + 16, 26, GOLD, 'right', width / 2);
    this.write(formatBigUsd(sum), x, y + 62, 46, WHITE, 'left', width);
    this.drawShares({ x, y: y + 96, width, height: BAR_HEIGHT }, sum > 0 ? liquidated.long / sum : 0, sum > 0 ? [RED, GREEN] : [GRAY, GRAY]);
    // Longs are those who lose when prices fall: in red.
    this.write(formatBigUsd(liquidated.long), x, y + 134, 24, RED, 'left', width / 2 - 6);
    this.write(formatBigUsd(liquidated.short), x + width, y + 134, 24, GREEN, 'right', width / 2 - 6);
  }
}

const sumOf = ({ long, short }: Liquidated) => long + short;
