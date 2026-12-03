import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import { indicatorName, indicatorNote, periodText } from '../i18n/marketText.ts';
import { formatBigUsd, formatChange, formatPercent, formatPoints } from '../market/format.ts';
import type { Indicator } from '../market/indicators.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { IndicatorBoardPlace } from './layout.ts';

const FRAME_COLOR = 0x8a5a3b;
const PIXELS_PER_METER = 190;

const NIGHT = '#10263a';
const GRID = '#2a4560';
const GRAY = '#8fa3b3';
const WHITE = '#ffffff';
const GOLD = '#f5b301';
const GREEN = '#3ddc84';
const RED = '#ff6b6b';

/** In pixels: around the board, below for the source, and the part of each row that the curve takes. */
const MARGIN = 34;
const FOOTER = 56;
const CURVE = { left: 0.5, inset: 46 };

/** A panel standing on the ground with a few figures of the market, one above the other, and their curves. */
export class IndicatorBoard {
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly ids: readonly string[];
  /** The last one received of each. */
  private readonly shown = new Map<string, Indicator>();
  private isLoading = true;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, { position, size, yaw, ids }: IndicatorBoardPlace) {
    this.ids = ids;
    const canvas = document.createElement('canvas');
    canvas.width = size[0] * PIXELS_PER_METER;
    canvas.height = size[1] * PIXELS_PER_METER;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;

    const wood = new THREE.MeshLambertMaterial({ color: FRAME_COLOR });
    // Unlit, to be read at night.
    const face = new THREE.MeshBasicMaterial({ map: this.texture });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), [wood, wood, wood, wood, face, wood]);
    mesh.position.set(...position);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    scene.add(mesh);
    physics.addFixedBox(mesh.position, new THREE.Vector3(...size), mesh.quaternion);
    language.follow(() => this.draw());
  }

  /** One that is not there any more keeps its last figure. */
  show(indicators: readonly Indicator[]) {
    for (const indicator of indicators) this.shown.set(indicator.id, indicator);
    this.isLoading = false;
    this.draw();
  }

  private draw() {
    const { context } = this;
    const { messages } = language;
    const missing = this.isLoading ? messages.loading : messages.noData;
    const { width, height } = context.canvas;
    context.fillStyle = NIGHT;
    context.fillRect(0, 0, width, height);
    const rowHeight = (height - FOOTER) / this.ids.length;
    this.ids.forEach((id, index) => {
      const top = index * rowHeight;
      const indicator = this.shown.get(id);
      if (indicator) this.drawRow(indicator, top, rowHeight);
      else this.write(missing, width / 2, top + rowHeight / 2, 40, GRAY, 'center');
      context.fillStyle = GRID;
      context.fillRect(MARGIN, top + rowHeight - 1, width - 2 * MARGIN, 2);
    });
    const half = width / 2 - MARGIN - 8;
    this.write(messages.data, MARGIN, height - FOOTER / 2, 26, GRAY, 'left', half);
    this.write(messages.curves, width - MARGIN, height - FOOTER / 2, 26, GRAY, 'right', half);
    this.texture.needsUpdate = true;
  }

  private drawRow(indicator: Indicator, top: number, rowHeight: number) {
    const { width } = this.context.canvas;
    const { change24h, unit, points } = indicator;
    const note = indicatorNote(indicator);
    const hasCurve = points.length >= 2;
    const textWidth = (hasCurve ? width * CURVE.left : width - MARGIN) - MARGIN - 16;
    const middle = top + rowHeight / 2;
    const line = (text: string, offset: number, fontSize: number, color: string) =>
      this.write(text, MARGIN, middle + offset, fontSize, color, 'left', textWidth);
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

  /** `y`: the middle of the line. */
  private write(text: string, x: number, y: number, fontSize: number, color: string, align: CanvasTextAlign, maxWidth?: number) {
    setFont(this.context, text, fontSize);
    this.context.fillStyle = color;
    this.context.textAlign = align;
    this.context.textBaseline = 'middle';
    this.context.fillText(text, x, y, maxWidth);
  }
}

function formatValue({ unit, value }: Pick<Indicator, 'unit' | 'value'>): string {
  if (unit === 'usd') return formatBigUsd(value);
  return unit === 'percent' ? formatPercent(value) : Math.round(value).toLocaleString(language.locales);
}
