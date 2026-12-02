import * as THREE from 'three';

const HEIGHT = 64;
const PADDING = 24;
const NAME_FONT = '700 34px system-ui, sans-serif';
/** Beside the name, for the coin and its count. */
const COUNT_WIDTH = 110;
/** In the world. */
const TAG_HEIGHT = 0.34;
const ABOVE_FEET = 2.1;

/** A player's name and number of coins, floating over their head. */
export class NameTag {
  readonly sprite: THREE.Sprite;
  private readonly name: string;
  /** In pixels: as long as the name needs. */
  private readonly width: number;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;

  constructor(name: string) {
    this.name = name;
    const canvas = document.createElement('canvas');
    this.context = canvas.getContext('2d')!;
    this.context.font = NAME_FONT;
    this.width = Math.ceil(2 * PADDING + this.context.measureText(name).width + COUNT_WIDTH);
    canvas.width = this.width;
    canvas.height = HEIGHT;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture }));
    this.sprite.scale.set((TAG_HEIGHT * this.width) / HEIGHT, TAG_HEIGHT, 1);
    this.sprite.position.y = ABOVE_FEET;
    this.setCoins(0);
  }

  setCoins(coins: number) {
    const { context, width } = this;
    context.clearRect(0, 0, width, HEIGHT);
    context.fillStyle = 'rgb(255 255 255 / 85%)';
    context.beginPath();
    context.roundRect(0, 0, width, HEIGHT, HEIGHT / 2);
    context.fill();

    context.font = NAME_FONT;
    context.textBaseline = 'middle';
    context.fillStyle = '#16324a';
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
    this.sprite.removeFromParent();
    this.sprite.material.dispose();
    this.texture.dispose();
  }
}
