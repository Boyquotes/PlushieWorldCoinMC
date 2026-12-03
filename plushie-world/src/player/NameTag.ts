import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { followNight } from '../ui/night.ts';

const HEIGHT = 64;
const PADDING = 24;
const FONT_SIZE = 34;
/** Beside the name, for the coin and its count. */
const COUNT_WIDTH = 110;
/** In the world. */
const TAG_HEIGHT = 0.34;
const ABOVE_FEET = 2.1;

const DAY_COLORS = { back: 'rgb(255 255 255 / 85%)', text: '#16324a' };
const NIGHT_COLORS = { back: 'rgb(16 38 58 / 85%)', text: '#e3eef5' };

/** A player's name and number of coins, floating over their head. */
export class NameTag {
  readonly sprite: THREE.Sprite;
  private name: string;
  /** In pixels: as long as the name needs. */
  private width: number;
  private readonly context: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private coins = 0;
  private colors = DAY_COLORS;
  private readonly unfollowNight: () => void;

  constructor(name: string) {
    this.name = name;
    const canvas = document.createElement('canvas');
    this.context = canvas.getContext('2d')!;
    this.width = this.resize();
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture }));
    this.sprite.position.y = ABOVE_FEET;
    this.scale();
    this.unfollowNight = followNight((night) => {
      this.colors = night ? NIGHT_COLORS : DAY_COLORS;
      this.setCoins(this.coins);
    });
  }

  setName(name: string) {
    if (name === this.name) return;
    this.name = name;
    this.width = this.resize();
    // Its size changed: the graphics card needs a new one.
    this.texture.dispose();
    this.scale();
    this.setCoins(this.coins);
  }

  private resize(): number {
    const { context } = this;
    setFont(context, this.name, FONT_SIZE);
    const width = Math.ceil(2 * PADDING + context.measureText(this.name).width + COUNT_WIDTH);
    context.canvas.width = width;
    context.canvas.height = HEIGHT;
    return width;
  }

  private scale() {
    this.sprite.scale.set((TAG_HEIGHT * this.width) / HEIGHT, TAG_HEIGHT, 1);
  }

  setCoins(coins: number) {
    const { colors, context, width } = this;
    this.coins = coins;
    context.clearRect(0, 0, width, HEIGHT);
    context.fillStyle = colors.back;
    context.beginPath();
    context.roundRect(0, 0, width, HEIGHT, HEIGHT / 2);
    context.fill();

    setFont(context, this.name, FONT_SIZE);
    context.textBaseline = 'middle';
    context.fillStyle = colors.text;
    context.textAlign = 'left';
    context.fillText(this.name, PADDING, HEIGHT / 2);
    context.textAlign = 'right';
    context.fillText(String(coins), width - PADDING, HEIGHT / 2);

    context.fillStyle = '#f5b301';
    context.beginPath();
    context.arc(width - PADDING - 62, HEIGHT / 2, 14, 0, 2 * Math.PI);
    context.fill();
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.unfollowNight();
    this.sprite.removeFromParent();
    this.sprite.material.dispose();
    this.texture.dispose();
  }
}
