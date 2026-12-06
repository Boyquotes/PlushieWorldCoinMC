import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import { formatUsd } from '../market/format.ts';
import type { NewCoin } from '../market/trending.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { RECENTLY_ADDED_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, MARGIN, Panel, WHITE } from './Panel.ts';

/** In pixels: the title, then a row for each recently added coin. */
const TITLE = { middle: 48, size: 44, height: 92 };
const ROWS = 10;
const DATE_WIDTH = 140;
const SYMBOL_WIDTH = 170;
const PRICE_WIDTH = 220;
const CHANGE_WIDTH = 170;

/** A panel with the 10 coins most recently added to CoinMarketCap. */
export class RecentlyAddedBoard extends Panel {
  private coins: readonly NewCoin[] | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, RECENTLY_ADDED_BOARD);
    language.follow(() => this.draw());
  }

  show(coins: readonly NewCoin[]) {
    this.coins = coins;
    this.draw();
  }

  protected drawContent() {
    this.write(language.messages.recentlyAdded, this.width / 2, TITLE.middle, TITLE.size, GOLD, 'center', this.width - 2 * MARGIN);
    this.drawLine(TITLE.height);
    this.writeNote(periodText('24h'));
    if (!this.coins) {
      this.writeMissing(true);
      return;
    }
    const rowHeight = (this.height - FOOTER - TITLE.height) / ROWS;
    this.coins.slice(0, ROWS).forEach((coin, index) => this.drawCoin(coin, TITLE.height + (index + 0.5) * rowHeight));
  }

  private drawCoin({ symbol, name, addedAt, rank, usd, change24h }: NewCoin, middle: number) {
    const right = this.width - MARGIN;
    const leftLabel = formatAdded(addedAt) ?? (rank !== null ? `#${rank.toLocaleString(language.locales)}` : '');
    if (leftLabel) this.write(leftLabel, MARGIN, middle, 24, GRAY, 'left', DATE_WIDTH - 12);
    const symbolLeft = MARGIN + DATE_WIDTH;
    this.write(symbol, symbolLeft, middle, 34, WHITE, 'left', SYMBOL_WIDTH - 12);
    const nameWidth = right - CHANGE_WIDTH - PRICE_WIDTH - symbolLeft - SYMBOL_WIDTH;
    this.write(name, symbolLeft + SYMBOL_WIDTH, middle, 26, GRAY, 'left', nameWidth - 12);
    this.write(formatUsd(usd), right - CHANGE_WIDTH - 12, middle, 32, WHITE, 'right', PRICE_WIDTH - 20);
    this.writeChange(change24h, right, middle, 30, CHANGE_WIDTH - 8);
  }
}

function formatAdded(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toLocaleDateString(language.locales, { month: 'short', day: 'numeric' });
}
