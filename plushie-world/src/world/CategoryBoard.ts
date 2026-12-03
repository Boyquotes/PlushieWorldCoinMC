import type * as THREE from 'three';
import { language } from '../i18n/language.ts';
import type { Category, CategoryCoin } from '../market/categories.ts';
import { formatBigUsd, formatChange, formatUsd } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CATEGORY_BOARD } from './layout.ts';
import { BLUE, CORAL, FOOTER, GOLD, GRAY, GREEN, MARGIN, NIGHT, Panel, RED, WHITE, type Area } from './Panel.ts';
import type { Press, Pressable } from './Pressable.ts';

/** In pixels: the buttons on the left, the coins of the one pressed on the right. */
const TITLE = { middle: 46, size: 44 };
const BUTTONS = { top: 88, width: 520, gap: 9 };
const LIST = { left: MARGIN + BUTTONS.width + 36, top: 138, rows: 10 };
const SYMBOL_WIDTH = 130;
const PRICE_WIDTH = 170;
const CHANGE_WIDTH = 140;

interface Button extends Area {
  category: Category;
  press: Press;
}

/** A panel with the categories of coins: pressing one shows its main coins. */
export class CategoryBoard extends Panel implements Pressable {
  private buttons: readonly Button[] = [];
  private aimed: Press | null = null;
  /** The id of the one pressed. */
  private chosen: string | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, CATEGORY_BOARD);
    language.follow(() => this.draw());
  }

  show(categories: readonly Category[]) {
    const height = (this.height - FOOTER - BUTTONS.top) / categories.length - BUTTONS.gap;
    this.buttons = categories.map((category, index) => ({
      x: MARGIN,
      y: BUTTONS.top + index * (height + BUTTONS.gap),
      width: BUTTONS.width,
      height,
      category,
      press: { label: category.name, run: () => this.choose(category.id) },
    }));
    this.aimed = null;
    this.draw();
  }

  pressAt({ uv, face }: THREE.Intersection): Press | null {
    if (!uv || face?.normal.z !== 1) return null;
    const x = uv.x * this.width;
    const y = (1 - uv.y) * this.height;
    const button = this.buttons.find((area) => x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height);
    return button?.press ?? null;
  }

  setAimed(press: Press | null) {
    if (press === this.aimed) return;
    this.aimed = press;
    this.draw();
  }

  private choose(id: string) {
    this.chosen = id;
    this.draw();
  }

  protected drawContent() {
    const { messages } = language;
    this.write(messages.categories, MARGIN, TITLE.middle, TITLE.size, WHITE, 'left', BUTTONS.width);
    if (this.buttons.length === 0) {
      this.writeMissing(true);
      return;
    }
    for (const button of this.buttons) this.drawButton(button);
    const category = this.buttons.find((button) => button.category.id === this.chosen)?.category;
    if (category) this.drawCategory(category);
    else this.write(messages.chooseCategory, (LIST.left + this.width - MARGIN) / 2, this.height / 2, 36, GRAY, 'center', this.width - MARGIN - LIST.left);
  }

  private drawButton({ category, press, ...area }: Button) {
    const isAimed = press === this.aimed;
    const isChosen = category.id === this.chosen;
    this.fillRounded(area, isAimed ? CORAL : isChosen ? GOLD : BLUE);
    const color = isChosen && !isAimed ? NIGHT : WHITE;
    const middle = area.y + area.height / 2;
    this.write(category.name, area.x + 18, middle, 30, color, 'left', area.width - 210);
    if (category.marketCap !== null) this.write(formatBigUsd(category.marketCap), area.x + area.width - 18, middle, 28, color, 'right', 160);
  }

  private drawCategory({ name, coinCount, coins }: Category) {
    const right = this.width - MARGIN;
    const full = right - LIST.left;
    this.write(name, LIST.left, TITLE.middle, 40, GOLD, 'left', full);
    const count = `${language.messages.cryptos} · ${coinCount.toLocaleString(language.locales)}`;
    this.write(count, LIST.left, 98, 28, GRAY, 'left', full);
    const rowHeight = (this.height - FOOTER - LIST.top) / LIST.rows;
    coins.slice(0, LIST.rows).forEach((coin, index) => this.drawCoin(coin, LIST.top + (index + 0.5) * rowHeight));
  }

  private drawCoin({ symbol, name, usd, change24h }: CategoryCoin, middle: number) {
    const right = this.width - MARGIN;
    this.write(symbol, LIST.left, middle, 32, WHITE, 'left', SYMBOL_WIDTH - 12);
    const nameWidth = right - CHANGE_WIDTH - PRICE_WIDTH - LIST.left - SYMBOL_WIDTH;
    this.write(name, LIST.left + SYMBOL_WIDTH, middle, 26, GRAY, 'left', nameWidth - 12);
    this.write(formatUsd(usd), right - CHANGE_WIDTH - 12, middle, 30, WHITE, 'right', PRICE_WIDTH - 20);
    if (change24h !== null) this.write(formatChange(change24h), right, middle, 28, change24h >= 0 ? GREEN : RED, 'right', CHANGE_WIDTH - 8);
  }
}
