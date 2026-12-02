import * as THREE from 'three';
import type { Price } from '../market/prices.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { Block } from './layout.ts';

const PIXELS = 512;
/** Below this, only the digits that count are shown. */
const SMALL_USD = 0.01;
const NIGHT = '#10263a';
const WHITE = '#ffffff';
const GRAY = '#8fa3b3';
const GREEN = '#3ddc84';
const RED = '#ff6b6b';

/** A box with a coin's price on its four sides. */
export class PriceBox {
  private symbol: string;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private price: Price | null = null;

  constructor(parent: THREE.Object3D, physics: PhysicsSystem | null, symbol: string, block: Block) {
    this.symbol = symbol;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;

    const { position, size, color } = block;
    // Unlit, so that the price reads as well in the shade.
    const side = new THREE.MeshBasicMaterial({ map: this.texture });
    const top = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), [side, side, top, top, side, side]);
    mesh.position.set(...position);
    mesh.castShadow = true;
    parent.add(mesh);
    physics?.addFixedBox(mesh.position, new THREE.Vector3(...size));

    this.draw('Loading…');
  }

  /** Null: the price is not available now; the last one stays, in gray. */
  show(price: Price | null) {
    if (price) {
      this.price = price;
      this.symbol = price.symbol;
    } else if (this.price) {
      this.price = { ...this.price, stale: true };
    }
    this.draw('No price now');
  }

  private draw(textWithoutPrice: string) {
    const { price } = this;
    this.context.fillStyle = NIGHT;
    this.context.fillRect(0, 0, PIXELS, PIXELS);
    this.write(this.symbol, 0.2, 110, GRAY);
    if (price) {
      this.write(formatUsd(price.usd), 0.47, 110, price.stale ? GRAY : WHITE);
      if (price.change24h !== null) this.writeChange(price.change24h, price.stale);
    } else {
      this.write(textWithoutPrice, 0.5, 60, GRAY);
    }
    this.write('Data: CoinMarketCap', 0.9, 34, GRAY);
    this.texture.needsUpdate = true;
  }

  private writeChange(percent: number, stale: boolean) {
    const up = percent >= 0;
    const color = up ? GREEN : RED;
    this.write(`${up ? '▲' : '▼'} ${formatPercent(percent)}`, 0.7, 64, stale ? GRAY : color);
  }

  /** A centered line; `y`: its middle, from 0 (top) to 1. */
  private write(text: string, y: number, fontSize: number, color: string) {
    this.context.font = `700 ${fontSize}px system-ui, sans-serif`;
    this.context.fillStyle = color;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
    this.context.fillText(text, PIXELS / 2, y * PIXELS, PIXELS * 0.92);
  }
}

/** Whole dollars for large prices, more digits for small ones. */
function formatUsd(usd: number): string {
  if (usd < SMALL_USD) {
    return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 4 });
  }
  const digits = usd >= 1000 ? 0 : usd >= 1 ? 2 : 6;
  return usd.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Math.min(digits, 2),
    maximumFractionDigits: digits,
  });
}

/** Without its sign: the arrow and the color say it. */
function formatPercent(percent: number): string {
  return `${Math.abs(percent).toFixed(2)}% 24h`;
}
