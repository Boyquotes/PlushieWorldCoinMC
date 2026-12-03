import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import { periodText } from '../i18n/marketText.ts';
import { loadChart, type ChartPoint } from '../market/charts.ts';
import { formatChange, formatUsd } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { chartBoardOf, type PriceBoxBlock } from './layout.ts';
import type { Press, Pressable } from './Pressable.ts';

const POLE_WIDTH = 0.35;
const FRAME_COLOR = 0x8a5a3b;
const PIXELS_PER_METER = 190;
/** The last point follows the price. */
const POLL_MS = 60_000;

const NIGHT = '#10263a';
const GRID = '#2a4560';
const GRAY = '#8fa3b3';
const WHITE = '#ffffff';
const BLUE = '#2f7fb8';
const GOLD = '#f5b301';
const CORAL = '#f0876a';
const GREEN = '#3ddc84';
const RED = '#ff6b6b';

/** Around the curve, in pixels: the title above, the buttons below, the prices on the right. */
const MARGIN = { top: 130, right: 150, bottom: 150, left: 30 };
const BUTTON = { height: 72, gap: 12, bottom: 22 };
const GRID_LINES = 3;

/** A billboard with a coin's price over a period, on both its sides; its buttons choose the period. */
export class ChartBoard implements Pressable {
  readonly mesh: THREE.Mesh;
  private readonly block: PriceBoxBlock;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  /** The label of each is its period, written the player's way when drawn. */
  private readonly presses: readonly Press[];
  private period: string;
  private points: ChartPoint[] | null = null;
  private isLoading = true;
  private aimed: Press | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, block: PriceBoxBlock, periods: readonly string[]) {
    this.block = block;
    const { board, pole } = chartBoardOf(block);
    const canvas = document.createElement('canvas');
    canvas.width = board.size[0] * PIXELS_PER_METER;
    canvas.height = board.size[1] * PIXELS_PER_METER;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;

    const wood = new THREE.MeshLambertMaterial({ color: FRAME_COLOR });
    // Unlit, to be read at night.
    const face = new THREE.MeshBasicMaterial({ map: this.texture });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(...board.size), [wood, wood, wood, wood, face, face]);
    this.mesh.position.set(...board.position);
    const post = new THREE.Mesh(new THREE.BoxGeometry(POLE_WIDTH, pole.size[1], POLE_WIDTH), wood);
    post.position.set(...pole.position);
    for (const mesh of [this.mesh, post]) {
      mesh.castShadow = true;
      scene.add(mesh);
    }
    for (const { position, size } of [board, pole]) {
      physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size));
    }

    this.presses = periods.map((period) => ({ label: period, run: () => this.choose(period) }));
    this.period = periods[0];
    language.follow(() => this.draw());
    void this.load();
    setInterval(() => void this.load(), POLL_MS);
  }

  pressAt({ uv, face }: THREE.Intersection): Press | null {
    if (!uv || Math.abs(face?.normal.z ?? 0) !== 1) return null;
    const { width, height } = this.context.canvas;
    const x = uv.x * width;
    const y = (1 - uv.y) * height;
    const index = this.presses.findIndex((_, i) => {
      const button = this.buttonArea(i);
      return x >= button.x && x < button.x + button.width && y >= button.y && y < button.y + BUTTON.height;
    });
    return this.presses[index] ?? null;
  }

  setAimed(press: Press | null) {
    if (press === this.aimed) return;
    this.aimed = press;
    this.draw();
  }

  private choose(period: string) {
    if (period === this.period) return;
    this.period = period;
    this.points = null;
    this.isLoading = true;
    this.draw();
    void this.load();
  }

  private async load() {
    // Nobody is looking: no need to spend the plan's credits.
    if (document.hidden) return;
    const { period } = this;
    const points = await loadChart(this.block.id, period);
    // Another period was chosen meanwhile.
    if (period !== this.period) return;
    // The last chart stays when there is no answer.
    if (points) this.points = points;
    this.isLoading = false;
    this.draw();
  }

  private draw() {
    const { context, points } = this;
    const { width, height } = context.canvas;
    context.fillStyle = NIGHT;
    context.fillRect(0, 0, width, height);
    if (points) {
      this.drawTitle(points);
      this.drawCurve(points);
    } else {
      this.write(`${this.block.symbol} · ${this.block.name}`, MARGIN.left, 60, 52, WHITE, 'left');
      this.write(this.isLoading ? language.messages.loading : language.messages.noData, width / 2, height / 2, 56, GRAY, 'center');
    }
    this.presses.forEach((press, index) => this.drawButton(press, index));
    this.texture.needsUpdate = true;
  }

  private drawTitle(points: readonly ChartPoint[]) {
    const { width } = this.context.canvas;
    const [first, last] = [points[0].usd, points[points.length - 1].usd];
    const change = (last / first - 1) * 100;
    this.write(`${this.block.symbol} · ${this.block.name}`, MARGIN.left, 42, 46, WHITE, 'left');
    this.write(language.messages.data, MARGIN.left, 94, 28, GRAY, 'left');
    this.write(formatUsd(last), width - MARGIN.left, 42, 52, WHITE, 'right');
    const label = `${formatChange(change)} ${periodText(this.period)}`;
    this.write(label, width - MARGIN.left, 94, 36, change >= 0 ? GREEN : RED, 'right');
  }

  private drawCurve(points: readonly ChartPoint[]) {
    const { context } = this;
    const { width, height } = context.canvas;
    const right = width - MARGIN.right;
    const bottom = height - MARGIN.bottom;
    const prices = points.map(({ usd }) => usd);
    const [low, high] = [Math.min(...prices), Math.max(...prices)];
    const [start, end] = [points[0].time, points[points.length - 1].time];
    const xOf = (time: number) => MARGIN.left + ((time - start) / Math.max(1, end - start)) * (right - MARGIN.left);
    // A flat price is drawn in the middle.
    const yOf = (usd: number) =>
      high > low ? bottom - ((usd - low) / (high - low)) * (bottom - MARGIN.top) : (MARGIN.top + bottom) / 2;

    for (let i = 0; i < GRID_LINES; i++) {
      const usd = low + ((high - low) * i) / (GRID_LINES - 1);
      const y = yOf(usd);
      context.fillStyle = GRID;
      context.fillRect(MARGIN.left, y - 1, right - MARGIN.left, 2);
      this.write(formatUsd(usd), right + 14, y, 30, GRAY, 'left', MARGIN.right - 24);
    }
    for (const [time, align] of [[start, 'left'], [(start + end) / 2, 'center'], [end, 'right']] as const) {
      this.write(this.formatTime(time, end - start), xOf(time), bottom + 30, 28, GRAY, align);
    }

    const color = prices[prices.length - 1] >= prices[0] ? GREEN : RED;
    context.beginPath();
    points.forEach(({ time, usd }) => context.lineTo(xOf(time), yOf(usd)));
    context.strokeStyle = color;
    context.lineWidth = 5;
    context.lineJoin = 'round';
    context.stroke();
    context.lineTo(right, bottom);
    context.lineTo(MARGIN.left, bottom);
    context.closePath();
    context.globalAlpha = 0.16;
    context.fillStyle = color;
    context.fill();
    context.globalAlpha = 1;
  }

  /** The hour within a day or so, the year beyond one, the day between. */
  private formatTime(time: number, span: number): string {
    const DAY_MS = 86_400_000;
    if (span < 2 * DAY_MS) return new Date(time).toLocaleTimeString(language.locales, { hour: '2-digit', minute: '2-digit' });
    const year = span > 300 * DAY_MS ? ({ year: 'numeric' } as const) : ({ day: 'numeric' } as const);
    return new Date(time).toLocaleDateString(language.locales, { month: 'short', ...year });
  }

  private drawButton(press: Press, index: number) {
    const { x, y, width } = this.buttonArea(index);
    const isChosen = press.label === this.period;
    this.context.fillStyle = press === this.aimed ? CORAL : isChosen ? GOLD : BLUE;
    this.context.beginPath();
    this.context.roundRect(x, y, width, BUTTON.height, 14);
    this.context.fill();
    const color = isChosen && press !== this.aimed ? NIGHT : WHITE;
    this.write(periodText(press.label), x + width / 2, y + BUTTON.height / 2, 38, color, 'center', width - 12);
  }

  private buttonArea(index: number): { x: number; y: number; width: number } {
    const { width, height } = this.context.canvas;
    const count = this.presses.length;
    const buttonWidth = (width - 2 * MARGIN.left - (count - 1) * BUTTON.gap) / count;
    return {
      x: MARGIN.left + index * (buttonWidth + BUTTON.gap),
      y: height - BUTTON.bottom - BUTTON.height,
      width: buttonWidth,
    };
  }

  /** `y`: the middle of the line. */
  private write(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    color: string,
    align: CanvasTextAlign,
    maxWidth?: number
  ) {
    setFont(this.context, text, fontSize);
    this.context.fillStyle = color;
    this.context.textAlign = align;
    this.context.textBaseline = 'middle';
    this.context.fillText(text, x, y, maxWidth);
  }
}
