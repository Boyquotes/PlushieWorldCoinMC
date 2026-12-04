import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import type { Candle, Candles } from '../market/candles.ts';
import { formatChange, formatUsd } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CANDLE_BOARD } from './layout.ts';
import { FOOTER, GOLD, GRAY, GREEN, GRID, MARGIN, NIGHT, Panel, RED, WHITE } from './Panel.ts';

const HOUR_MS = 3_600_000;
/** In pixels: the title, the candles under it, their prices on the right, their hours below. */
const TITLE = { middle: 48, size: 40, height: 92 };
const PLOT = { top: 120, right: 170, bottom: 46 };
const GRID_LINES = 4;
/** Of each candle's slot. */
const BODY_SHARE = 0.62;

/** A panel with a coin's last candles, hour by hour, and the one still open, which follows the price of now. */
export class CandleBoard extends Panel {
  private candles: Candles | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, CANDLE_BOARD);
    language.follow(() => this.draw());
  }

  show(candles: Candles) {
    this.candles = candles;
    this.draw();
  }

  protected drawContent() {
    const { candles } = this;
    if (!candles) {
      this.write(`BTC · ${language.messages.hourlyCandles}`, MARGIN, TITLE.middle, TITLE.size, WHITE, 'left', this.width - 2 * MARGIN);
      this.drawLine(TITLE.height);
      this.writeMissing(true);
      return;
    }
    const all = [...candles.candles, openCandle(candles)];
    const titleWidth = this.width - 2 * MARGIN - 320;
    this.write(`${candles.symbol} · ${language.messages.hourlyCandles}`, MARGIN, TITLE.middle, TITLE.size, WHITE, 'left', titleWidth);
    this.write(formatUsd(candles.usd), this.width - MARGIN, TITLE.middle, 46, WHITE, 'right', 310);
    this.drawLine(TITLE.height);
    this.drawCandles(all);
    // Over the whole chart, from the first candle's open to now.
    const change = (candles.usd / all[0].open - 1) * 100;
    const hours = Math.round((Date.now() - all[0].time) / HOUR_MS);
    const label = `${formatChange(change)} ${periodText(`${hours}h`)}`;
    this.write(label, this.width - MARGIN, this.height - FOOTER / 2, 28, change >= 0 ? GREEN : RED, 'right', this.width / 2 - MARGIN - 8);
  }

  private drawCandles(candles: readonly Candle[]) {
    const { context } = this;
    const left = MARGIN;
    const right = this.width - PLOT.right;
    const bottom = this.height - FOOTER - PLOT.bottom;
    const low = Math.min(...candles.map((candle) => candle.low));
    const high = Math.max(...candles.map((candle) => candle.high));
    const yOf = (usd: number) => (high > low ? bottom - ((usd - low) / (high - low)) * (bottom - PLOT.top) : (PLOT.top + bottom) / 2);
    const slot = (right - left) / candles.length;

    for (let i = 0; i < GRID_LINES; i++) {
      const usd = low + ((high - low) * i) / (GRID_LINES - 1);
      context.fillStyle = GRID;
      context.fillRect(left, yOf(usd) - 1, right - left, 2);
      this.write(formatUsd(usd), right + 14, yOf(usd), 26, GRAY, 'left', PLOT.right - 20);
    }
    candles.forEach((candle, index) => {
      const middle = left + (index + 0.5) * slot;
      context.globalAlpha = index === candles.length - 1 ? 0.6 : 1;
      context.fillStyle = candle.close >= candle.open ? GREEN : RED;
      context.fillRect(middle - 1.5, yOf(candle.high), 3, Math.max(1, yOf(candle.low) - yOf(candle.high)));
      const top = yOf(Math.max(candle.open, candle.close));
      context.fillRect(middle - (slot * BODY_SHARE) / 2, top, slot * BODY_SHARE, Math.max(2, yOf(Math.min(candle.open, candle.close)) - top));
      context.globalAlpha = 1;
    });
    this.drawPriceLine(candles.at(-1)!.close, yOf, left, right);
    const times = [0, Math.floor(candles.length / 2), candles.length - 1];
    times.forEach((index, i) => {
      const align = (['left', 'center', 'right'] as const)[i];
      const x = i === 0 ? left : i === 2 ? right : left + (index + 0.5) * slot;
      this.write(this.formatHour(candles[index].time), x, bottom + 26, 24, GRAY, align);
    });
  }

  /** Dashed, across the candles, with the price in a label on the right. */
  private drawPriceLine(usd: number, yOf: (usd: number) => number, left: number, right: number) {
    const { context } = this;
    const y = yOf(usd);
    context.save();
    context.strokeStyle = GOLD;
    context.lineWidth = 2;
    context.setLineDash([10, 8]);
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(right, y);
    context.stroke();
    context.restore();
    this.fillRounded({ x: right + 6, y: y - 18, width: PLOT.right - 12, height: 36 }, GOLD);
    this.write(formatUsd(usd), right + 14, y, 24, NIGHT, 'left', PLOT.right - 28);
  }

  /** The day and the hour: the chart spans two days. */
  private formatHour(time: number): string {
    return new Date(time).toLocaleString(language.locales, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  }
}

/** The candle still open: from the last close to the price of now. */
function openCandle({ candles, usd }: Candles): Candle {
  const last = candles.at(-1)!;
  const open = last.close;
  return { time: last.time + HOUR_MS, open, high: Math.max(open, usd), low: Math.min(open, usd), close: usd };
}
