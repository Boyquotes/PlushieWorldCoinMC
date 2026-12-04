import * as THREE from 'three';
import { fitText, setFont } from '../i18n/canvasText.ts';
import { fill } from '../i18n/fill.ts';
import { language } from '../i18n/language.ts';
import { LANGUAGES, type Language } from '../i18n/languages.ts';
import { fearGreedColor } from '../market/fearGreed.ts';
import { GRAY_BELOW, SUNNY_ABOVE, WEATHERS, type Weather } from '../market/weather.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { GUIDE_BOARD } from './layout.ts';
import { HALO_COLORS } from '../player/hornHalo.ts';
import { MOODS } from './moods.ts';
import type { Press, Pressable } from './Pressable.ts';
import { SUN_COLOR } from './Sun.ts';

const FRAME_COLOR = 0x8a5a3b;
const PIXELS_PER_METER = 190;

const NIGHT = '#10263a';
const ROW = '#1a3550';
const GRAY = '#8fa3b3';
const WHITE = '#ffffff';
const BLUE = '#2f7fb8';
const GOLD = '#f5b301';
const CORAL = '#f0876a';
/** As the horns are. */
const HORN = '#e9dcc0';

/** In pixels, from the top to the bottom. */
const MARGIN = 34;
const TITLE = { middle: 52, size: 46 };
const SKY = { middle: 126, size: 34 };
const WEATHER = { top: 158, height: 100, gap: 12, padding: 14, icon: 124, text: 34 };
const RANGE_WIDTH = 190;
const GROUND = { middle: 530, size: 34 };
const BAR = { top: 566, height: 46, needle: 16 };
const MEANING = { middle: 678, height: 88, size: 29, gap: 20 };
const HORNS = { middle: 768, size: 34 };
const HORN_ROWS = { top: 800, height: 100, gap: 12 };
const FOOTER = { top: 1038, height: 70, buttonWidth: 440 };
/** Of the numbers and the words beside a heading, as a share of the board. */
const NOW_SHARE = 0.34;

const CHOICES = { columns: 6, rows: 8, top: 24, bottom: 730, gap: 10 };
const CORNER = 14;

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Button extends Area {
  press: Press;
  isChosen: boolean;
  fonts: string;
}

/** A panel before the gate that says, in the player's language, what the sky and the ground show. Its button changes the language. */
export class GuideBoard implements Pressable {
  readonly mesh: THREE.Mesh;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private language: Language = LANGUAGES[0];
  private choosing = false;
  private buttons: readonly Button[] = [];
  private aimed: Press | null = null;
  private weather: Weather | null = null;
  /** Null when not known. */
  private change: number | null = null;
  private fearGreed: number | null = null;
  /** Of TOTAL, TOTAL2, and TOTAL3 over the last hour, on average; null when not known. */
  private hourChange: number | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    const { position, size, yaw } = GUIDE_BOARD;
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
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), [wood, wood, wood, wood, face, wood]);
    this.mesh.position.set(...position);
    this.mesh.rotation.y = yaw;
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    physics.addFixedBox(this.mesh.position, new THREE.Vector3(...size), this.mesh.quaternion);

    language.follow((current) => {
      this.language = current;
      this.choosing = false;
      this.rebuild();
    });
  }

  showWeather(weather: Weather, change: number | null) {
    this.weather = weather;
    this.change = change;
    this.draw();
  }

  showFearGreed(value: number) {
    this.fearGreed = value;
    this.draw();
  }

  showHourChange(change: number | null) {
    this.hourChange = change;
    this.draw();
  }

  pressAt({ uv, face }: THREE.Intersection): Press | null {
    if (!uv || face?.normal.z !== 1) return null;
    const { width, height } = this.context.canvas;
    const x = uv.x * width;
    const y = (1 - uv.y) * height;
    const button = this.buttons.find((area) => x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height);
    return button?.press ?? null;
  }

  setAimed(press: Press | null) {
    if (press === this.aimed) return;
    this.aimed = press;
    this.draw();
  }

  /** With the buttons of what it shows now. */
  private rebuild() {
    this.buttons = this.choosing ? [...this.choiceButtons(), this.languageButton()] : [this.languageButton()];
    this.aimed = null;
    this.draw();
  }

  /** Opens the languages, and closes them. */
  private languageButton(): Button {
    const { messages, name, fonts = '' } = this.language;
    // The globe says what it is to those who cannot read the rest.
    const label = this.choosing ? `✕  ${name}` : `🌐 ${messages.language} · ${name}`;
    const run = () => {
      this.choosing = !this.choosing;
      this.rebuild();
    };
    const { top, height, buttonWidth } = FOOTER;
    const x = this.mirror(MARGIN, buttonWidth);
    return { x, y: top, width: buttonWidth, height, press: { label, run }, isChosen: false, fonts };
  }

  private choiceButtons(): Button[] {
    const { columns, rows, top, bottom, gap } = CHOICES;
    const width = (this.context.canvas.width - 2 * MARGIN - (columns - 1) * gap) / columns;
    const height = (bottom - top - (rows - 1) * gap) / rows;
    return LANGUAGES.map((choice, index) => ({
      x: MARGIN + (index % columns) * (width + gap),
      y: top + Math.floor(index / columns) * (height + gap),
      width,
      height,
      press: { label: choice.name, run: () => language.choose(choice) },
      isChosen: choice === this.language,
      fonts: choice.fonts ?? '',
    }));
  }

  private draw() {
    const { context } = this;
    const { width, height } = context.canvas;
    context.fillStyle = NIGHT;
    context.fillRect(0, 0, width, height);
    if (!this.choosing) {
      const { messages } = this.language;
      this.write(messages.title, { x: MARGIN, middle: TITLE.middle, width: width - 2 * MARGIN }, TITLE.size, WHITE, 'center');
      this.drawSky();
      this.drawGround();
      this.drawHorns();
    }
    const footerMiddle = FOOTER.top + FOOTER.height / 2;
    const footerLeft = MARGIN + FOOTER.buttonWidth + 24;
    this.write(this.language.messages.data, { x: footerLeft, middle: footerMiddle, width: width - MARGIN - footerLeft }, 26, GRAY, 'end');
    for (const button of this.buttons) this.drawButton(button);
    this.texture.needsUpdate = true;
  }

  private drawSky() {
    const { messages } = this.language;
    const percent = (value: number) => this.format(value / 100, { style: 'percent', maximumFractionDigits: 1 });
    this.drawHeading(messages.sky, SKY, this.change === null ? null : this.formatChange(this.change));
    // Never in the messages: the board always says what the sky follows.
    const ranges: Record<Weather, string> = {
      gray: `< ${percent(GRAY_BELOW)}`,
      cloudy: `${percent(GRAY_BELOW)} – ${percent(SUNNY_ABOVE)}`,
      sunny: `> ${percent(SUNNY_ABOVE)}`,
    };
    const { width } = this.context.canvas;
    WEATHERS.forEach((weather, index) => {
      const { top, height, gap, padding, icon, text } = WEATHER;
      const y = top + index * (height + gap);
      const isNow = weather === this.weather;
      this.fillRounded({ x: MARGIN, y, width: width - 2 * MARGIN, height }, ROW);
      if (isNow) this.strokeRounded({ x: MARGIN, y, width: width - 2 * MARGIN, height }, GOLD);
      const iconArea = { x: this.mirror(MARGIN + padding, icon), y: y + padding, width: icon, height: height - 2 * padding };
      this.drawWeather(weather, iconArea);
      const left = MARGIN + padding + icon + 22;
      const right = width - MARGIN - RANGE_WIDTH - padding;
      const middle = y + height / 2;
      this.write(messages[weather], { x: left, middle, width: right - left - 16, height: height - 10 }, text, WHITE, 'start');
      this.write(ranges[weather], { x: right, middle, width: RANGE_WIDTH }, 34, isNow ? GOLD : GRAY, 'end', true);
    });
  }

  /** As the sky is by day. */
  private drawWeather(weather: Weather, area: Area) {
    const { context } = this;
    const { sky, cloud } = MOODS[weather].day;
    context.save();
    context.beginPath();
    context.roundRect(area.x, area.y, area.width, area.height, CORNER);
    context.clip();
    const disc = (x: number, y: number, radius: number) => {
      context.beginPath();
      context.arc(area.x + x * area.width, area.y + y * area.height, radius * area.height, 0, 2 * Math.PI);
      context.fill();
    };
    context.fillStyle = `#${sky.getHexString()}`;
    context.fillRect(area.x, area.y, area.width, area.height);
    if (weather === 'sunny') {
      context.fillStyle = `#${new THREE.Color(SUN_COLOR).getHexString()}`;
      disc(0.5, 0.5, 0.32);
    } else {
      context.fillStyle = `#${cloud.getHexString()}`;
      const clouds = weather === 'gray' ? [[0.2, 0.3], [0.62, 0.28], [0.92, 0.6], [0.38, 0.75]] : [[0.5, 0.52]];
      for (const [x, y] of clouds) {
        disc(x - 0.13, y + 0.04, 0.17);
        disc(x, y - 0.05, 0.23);
        disc(x + 0.14, y + 0.04, 0.16);
      }
    }
    context.restore();
  }

  private drawGround() {
    const { context, fearGreed } = this;
    const { messages, rightToLeft } = this.language;
    this.drawHeading(messages.ground, GROUND, fearGreed === null ? null : this.format(Math.round(fearGreed)));

    const barWidth = context.canvas.width - 2 * MARGIN;
    const { top, height, needle } = BAR;
    const ends = rightToLeft ? [MARGIN + barWidth, MARGIN] : [MARGIN, MARGIN + barWidth];
    const gradient = context.createLinearGradient(ends[0], 0, ends[1], 0);
    for (const value of [0, 25, 50, 75, 100]) {
      gradient.addColorStop(value / 100, `#${fearGreedColor(value).toString(16).padStart(6, '0')}`);
    }
    this.fillRounded({ x: MARGIN, y: top, width: barWidth, height }, gradient);
    const numbers = [[0, 'start'], [50, 'center'], [100, 'end']] as const;
    for (const [value, align] of numbers) {
      const place = { x: MARGIN + 14, middle: top + height / 2, width: barWidth - 28 };
      this.write(this.format(value), place, 28, NIGHT, align);
    }
    if (fearGreed !== null) {
      const x = ends[0] + ((ends[1] - ends[0]) * fearGreed) / 100;
      const left = THREE.MathUtils.clamp(x - needle / 2, MARGIN, MARGIN + barWidth - needle);
      this.fillRounded({ x: left, y: top - 8, width: needle, height: height + 16 }, WHITE);
      this.strokeRounded({ x: left, y: top - 8, width: needle, height: height + 16 }, NIGHT);
    }

    const meanings = [['red', 'start'], ['yellow', 'center'], ['green', 'end']] as const;
    const meaningWidth = (barWidth - 2 * MEANING.gap) / 3;
    meanings.forEach(([key, align], index) => {
      const x = MARGIN + index * (meaningWidth + MEANING.gap);
      this.write(messages[key], { x, middle: MEANING.middle, width: meaningWidth, height: MEANING.height }, MEANING.size, WHITE, align);
    });
  }

  /** Red when the hour went down, green when it went up. */
  private drawHorns() {
    const { messages } = this.language;
    const { width } = this.context.canvas;
    const { padding, icon, text } = WEATHER;
    const change = this.hourChange;
    this.drawHeading(messages.horns, HORNS, change === null ? null : this.formatChange(change));
    const zero = this.format(0, { style: 'percent' });
    const rows = [
      { color: HALO_COLORS.down, meaning: messages.hornsHalo, range: `< ${zero}`, isNow: change !== null && change < 0 },
      { color: HALO_COLORS.up, meaning: messages.hornsGreen, range: `> ${zero}`, isNow: change !== null && change > 0 },
    ];
    rows.forEach(({ color, meaning, range, isNow }, index) => {
      const { top, height, gap } = HORN_ROWS;
      const y = top + index * (height + gap);
      const row = { x: MARGIN, y, width: width - 2 * MARGIN, height };
      this.fillRounded(row, ROW);
      if (isNow) this.strokeRounded(row, GOLD);
      this.drawHornIcon({ x: this.mirror(MARGIN + padding, icon), y: y + padding, width: icon, height: height - 2 * padding }, color);
      const left = MARGIN + padding + icon + 22;
      const right = width - MARGIN - RANGE_WIDTH - padding;
      const middle = y + height / 2;
      this.write(meaning, { x: left, middle, width: right - left - 16, height: height - 10 }, text, WHITE, 'start');
      this.write(range, { x: right, middle, width: RANGE_WIDTH }, 34, isNow ? GOLD : GRAY, 'end', true);
    });
  }

  /** Two horns in their halo, at night. */
  private drawHornIcon(area: Area, color: number) {
    const glowing = (alpha: number) => `rgba(${color >> 16}, ${(color >> 8) & 0xff}, ${color & 0xff}, ${alpha})`;
    const { context } = this;
    context.save();
    context.beginPath();
    context.roundRect(area.x, area.y, area.width, area.height, CORNER);
    context.clip();
    context.fillStyle = NIGHT;
    context.fillRect(area.x, area.y, area.width, area.height);
    const unit = area.height;
    for (const side of [-1, 1]) {
      const root = { x: area.x + area.width / 2 + side * 0.28 * unit, y: area.y + 0.9 * unit };
      const tip = { x: root.x + side * 0.18 * unit, y: area.y + 0.1 * unit };
      const glow = context.createRadialGradient(tip.x, (tip.y + root.y) / 2, 0, tip.x, (tip.y + root.y) / 2, 0.5 * unit);
      glow.addColorStop(0, glowing(0.9));
      glow.addColorStop(1, glowing(0));
      context.fillStyle = glow;
      context.fillRect(area.x, area.y, area.width, area.height);
      // A crescent: from the outer side of a wide root, out and up to the tip, then back down its inner side.
      context.fillStyle = HORN;
      context.beginPath();
      context.moveTo(root.x + side * 0.13 * unit, root.y);
      context.quadraticCurveTo(root.x + side * 0.5 * unit, root.y - 0.25 * unit, tip.x, tip.y);
      context.quadraticCurveTo(root.x + side * 0.16 * unit, root.y - 0.45 * unit, root.x - side * 0.13 * unit, root.y);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  /** A heading, and what is measured now across from it. */
  private drawHeading(text: string, { middle, size }: { middle: number; size: number }, now: string | null) {
    const full = this.context.canvas.width - 2 * MARGIN;
    const nowWidth = now === null ? 0 : full * NOW_SHARE;
    this.write(text, { x: MARGIN, middle, width: full - nowWidth - 16 }, size, GOLD, 'start');
    if (now === null) return;
    const label = fill(this.language.messages.now, { value: now });
    this.write(label, { x: MARGIN + full - nowWidth, middle, width: nowWidth }, size, WHITE, 'end');
  }

  private drawButton({ press, isChosen, fonts, ...area }: Button) {
    const isAimed = press === this.aimed;
    this.fillRounded(area, isAimed ? CORAL : isChosen ? GOLD : BLUE);
    const { context } = this;
    setFont(context, press.label, 34, 700, fonts);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = isChosen && !isAimed ? NIGHT : WHITE;
    context.fillText(press.label, area.x + area.width / 2, area.y + area.height / 2, area.width - 20);
  }

  /** The left side of something, on the other side of the board for those who read from the right. */
  private mirror(x: number, width: number): number {
    return this.language.rightToLeft ? this.context.canvas.width - x - width : x;
  }

  /**
   * In a place given as if read from the left. On lines if it has a height, on one otherwise; smaller if it has to be.
   * `numbers`: always from the left to the right.
   */
  private write(
    text: string,
    place: { x: number; middle: number; width: number; height?: number },
    size: number,
    color: string,
    align: 'start' | 'center' | 'end',
    numbers = false
  ) {
    const { context } = this;
    const { rightToLeft = false } = this.language;
    const { lines, lineHeight } = fitText(context, text, place.width, place.height, size);
    const left = this.mirror(place.x, place.width);
    const atRight = (align === 'end') !== rightToLeft;
    const x = align === 'center' ? left + place.width / 2 : atRight ? left + place.width : left;
    context.direction = rightToLeft && !numbers ? 'rtl' : 'ltr';
    context.textAlign = align === 'center' ? 'center' : atRight ? 'right' : 'left';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    lines.forEach((line, index) => {
      const y = place.middle + (index - (lines.length - 1) / 2) * lineHeight;
      context.fillText(line, x, y, place.width);
    });
  }

  private formatChange(change: number): string {
    return this.format(change / 100, { style: 'percent', maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  }

  private format(value: number, options?: Intl.NumberFormatOptions): string {
    return value.toLocaleString(language.locales, options);
  }

  private fillRounded({ x, y, width, height }: Area, fill: string | CanvasGradient) {
    this.context.fillStyle = fill;
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, Math.min(CORNER, width / 2));
    this.context.fill();
  }

  private strokeRounded({ x, y, width, height }: Area, color: string) {
    this.context.strokeStyle = color;
    this.context.lineWidth = 4;
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, Math.min(CORNER, width / 2));
    this.context.stroke();
  }
}
