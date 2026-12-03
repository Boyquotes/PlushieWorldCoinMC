import type * as THREE from 'three';
import { fill } from '../i18n/fill.ts';
import { language } from '../i18n/language.ts';
import { volumeText } from '../i18n/marketText.ts';
import type { CexDex, Volumes } from '../market/cexDex.ts';
import { formatBigUsd, formatPercent } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CEX_DEX_BOARD } from './layout.ts';
import { BLUE, FOOTER, GOLD, GRAY, MARGIN, Panel, WHITE } from './Panel.ts';

const TITLE = { middle: 42, size: 42 };
const TOTAL = { top: 78, height: 178 };
const SYMBOL_WIDTH = 130;
const PERCENT_WIDTH = 150;
const BAR_HEIGHT = 22;
const COLORS = [BLUE, GOLD] as const;

/** A panel with where coins are traded: centralized exchanges, or decentralized ones. */
export class CexDexBoard extends Panel {
  private volumes: CexDex | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, CEX_DEX_BOARD);
    language.follow(() => this.draw());
  }

  show(volumes: CexDex) {
    this.volumes = volumes;
    this.draw();
  }

  protected drawContent() {
    const { messages, locales } = language;
    const title = `${volumeText()} · CEX / DEX`;
    this.write(title, this.width / 2, TITLE.middle, TITLE.size, WHITE, 'center', this.width - 2 * MARGIN);
    const { volumes } = this;
    if (!volumes) {
      this.writeMissing(true);
      return;
    }
    this.drawTotal(volumes.total);
    const top = TOTAL.top + TOTAL.height;
    this.drawLine(top);
    const rowHeight = (this.height - FOOTER - top) / Math.max(1, volumes.coins.length);
    volumes.coins.forEach((coin, index) => this.drawCoin(coin, top + (index + 0.5) * rowHeight));
    const count = volumes.coinCount.toLocaleString(locales);
    this.writeNote(`${messages.cryptos} · ${count} · ${fill(messages.without, { coins: messages.stablecoins })}`);
  }

  private drawTotal(total: Volumes) {
    const width = this.width - 2 * MARGIN;
    const half = width / 2 - 12;
    const sides = [['CEX', total.cex, MARGIN, 'left'], ['DEX', total.dex, MARGIN + width, 'right']] as const;
    sides.forEach(([name, usd, x, align], index) => {
      const share = formatPercent(total.cex + total.dex > 0 ? (usd / (total.cex + total.dex)) * 100 : 0);
      this.write(`${name} · ${share}`, x, TOTAL.top + 32, 36, index === 0 ? WHITE : GOLD, align, half);
      this.write(formatBigUsd(usd), x, TOTAL.top + 88, 54, WHITE, align, half);
    });
    this.drawShares({ x: MARGIN, y: TOTAL.top + 130, width, height: 26 }, shareOfCex(total), COLORS);
  }

  private drawCoin({ symbol, ...volumes }: CexDex['coins'][number], middle: number) {
    this.write(symbol, MARGIN, middle, 34, WHITE, 'left', SYMBOL_WIDTH - 12);
    const width = this.width - 2 * MARGIN - SYMBOL_WIDTH - 2 * PERCENT_WIDTH;
    const x = MARGIN + SYMBOL_WIDTH + PERCENT_WIDTH;
    const share = shareOfCex(volumes);
    this.write(formatPercent(share * 100), x - 14, middle, 30, GRAY, 'right', PERCENT_WIDTH - 20);
    this.drawShares({ x, y: middle - BAR_HEIGHT / 2, width, height: BAR_HEIGHT }, share, COLORS);
    this.write(formatPercent((1 - share) * 100), this.width - MARGIN, middle, 30, GOLD, 'right', PERCENT_WIDTH - 20);
  }
}

/** From 0 to 1. */
function shareOfCex({ cex, dex }: Volumes): number {
  return cex + dex > 0 ? cex / (cex + dex) : 0;
}
