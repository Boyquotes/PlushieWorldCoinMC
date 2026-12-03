import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import { indicatorName, indicatorNote, periodText, volumeText } from '../i18n/marketText.ts';
import { formatBigUsd, formatChange, formatPercent, formatPoints } from '../market/format.ts';
import type { Indicator } from '../market/indicators.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { IndicatorBoardPlace } from './layout.ts';
import { FOOTER, GOLD, GRAY, GREEN, MARGIN, Panel, RED, WHITE } from './Panel.ts';

/** The part of each row that the curve takes, in pixels around it, and the height for which the texts' sizes are. */
const CURVE = { left: 0.5, inset: 46 };
const FULL_ROW = 230;

/** A panel with a few figures of the market, one above the other, and their curves. A row may have several small figures. */
export class IndicatorBoard extends Panel {
  private readonly rows: IndicatorBoardPlace['rows'];
  /** The last one received of each. */
  private readonly shown = new Map<string, Indicator>();
  private isLoading = true;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, place: IndicatorBoardPlace) {
    super(scene, physics, place);
    this.rows = place.rows;
    language.follow(() => this.draw());
  }

  /** One that is not there any more keeps its last figure. */
  show(indicators: readonly Indicator[]) {
    for (const indicator of indicators) this.shown.set(indicator.id, indicator);
    this.isLoading = false;
    this.draw();
  }

  protected drawContent() {
    const rowHeight = (this.height - FOOTER) / this.rows.length;
    this.rows.forEach((row, index) => {
      const top = index * rowHeight;
      const indicators = [row].flat().map((id) => this.shown.get(id)).filter((indicator) => indicator !== undefined);
      if (indicators.length === 0) this.writeMissing(this.isLoading, top + rowHeight / 2);
      else if (Array.isArray(row)) this.drawSmall(indicators, top, rowHeight);
      else this.drawRow(indicators[0], top, rowHeight);
      this.drawLine(top + rowHeight);
    });
    this.writeNote(language.messages.curves);
  }

  /** Side by side. */
  private drawSmall(indicators: readonly Indicator[], top: number, rowHeight: number) {
    const width = (this.width - 2 * MARGIN) / indicators.length;
    indicators.forEach((indicator, index) => {
      const center = MARGIN + (index + 0.5) * width;
      this.write(indicatorName(indicator), center, top + rowHeight / 2 - 40, 34, GRAY, 'center', width - 20);
      this.write(formatValue(indicator), center, top + rowHeight / 2 + 24, 56, WHITE, 'center', width - 20);
    });
  }

  private drawRow(indicator: Indicator, top: number, rowHeight: number) {
    const { width } = this;
    const { change24h, unit, points, volume24h } = indicator;
    const volume = volume24h === null ? null : `${volumeText()} · ${formatBigUsd(volume24h)}`;
    const note = volume ?? indicatorNote(indicator);
    const scale = Math.min(1, rowHeight / FULL_ROW);
    const hasCurve = points.length >= 2;
    const textWidth = (hasCurve ? width * CURVE.left : width - MARGIN) - MARGIN - 16;
    const middle = top + rowHeight / 2;
    const line = (text: string, offset: number, fontSize: number, color: string) =>
      this.write(text, MARGIN, middle + offset * scale, fontSize * scale, color, 'left', textWidth);
    line(indicatorName(indicator), -80, 36, WHITE);
    line(formatValue(indicator), -18, 70, WHITE);
    if (change24h !== null) {
      const change = unit === 'percent' ? formatPoints(change24h) : formatChange(change24h);
      line(`${change} ${periodText('24h')}`, 42, 34, change24h >= 0 ? GREEN : RED);
    }
    if (note) line(note, change24h === null ? 42 : 84, 28, GRAY);
    if (hasCurve) this.drawCurve(indicator, top + CURVE.inset, rowHeight - 2 * CURVE.inset);
  }

  private drawCurve({ points, unit }: Indicator, top: number, height: number) {
    const { context } = this;
    const { width } = context.canvas;
    const [left, right] = [width * CURVE.left, width - MARGIN];
    const bottom = top + height;
    const values = points.map(({ value }) => value);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const [start, end] = [points[0].time, points[points.length - 1].time];
    const xOf = (time: number) => left + ((time - start) / Math.max(1, end - start)) * (right - left);
    // A flat curve is drawn in the middle.
    const yOf = (value: number) => (high > low ? bottom - ((value - low) / (high - low)) * height : (top + bottom) / 2);

    const rises = values[values.length - 1] >= values[0];
    const color = unit !== 'usd' ? GOLD : rises ? GREEN : RED;
    context.beginPath();
    points.forEach(({ time, value }) => context.lineTo(xOf(time), yOf(value)));
    context.strokeStyle = color;
    context.lineWidth = 5;
    context.lineJoin = 'round';
    context.stroke();
    context.lineTo(right, bottom);
    context.lineTo(left, bottom);
    context.closePath();
    context.globalAlpha = 0.16;
    context.fillStyle = color;
    context.fill();
    context.globalAlpha = 1;
    this.write(formatValue({ unit, value: high }), right, top - 22, 24, GRAY, 'right');
    this.write(formatValue({ unit, value: low }), right, bottom + 22, 24, GRAY, 'right');
  }
}

function formatValue({ unit, value }: Pick<Indicator, 'unit' | 'value'>): string {
  if (unit === 'usd') return formatBigUsd(value);
  return unit === 'percent' ? formatPercent(value) : Math.round(value).toLocaleString(language.locales);
}
