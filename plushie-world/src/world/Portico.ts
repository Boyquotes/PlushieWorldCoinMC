import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import { labelText } from '../i18n/marketText.ts';
import { fearGreedColor, type FearGreed } from '../market/fearGreed.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { createCmcLogo } from './cmcLogo.ts';
import { GATE_WIDTH, WORLD_SIZE } from './layout.ts';

const STONE = 0xf1ece0;
const PILLAR = new THREE.Vector3(1.4, 7, 1.4);
const BEAM_HEIGHT = 1;
const LOGO_RADIUS = 3;
const SIGN = new THREE.Vector3(6.6, 2.5, 0.2);
const PIXELS_PER_METER = 150;
const NIGHT = '#10263a';
const WHITE = '#ffffff';
const GRAY = '#8fa3b3';

/** The way into the world: CoinMarketCap's logo on top, and a sign with the Fear and Greed index under it. */
export class Portico {
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private index: FearGreed | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    const z = (WORLD_SIZE - 1) / 2;
    const stone = new THREE.MeshLambertMaterial({ color: STONE });
    const addSolid = (size: THREE.Vector3, x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), stone);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      physics.addFixedBox(mesh.position, size);
    };
    const pillarX = (GATE_WIDTH + PILLAR.x) / 2;
    for (const side of [-1, 1]) addSolid(PILLAR, side * pillarX, PILLAR.y / 2);
    const beamWidth = 2 * pillarX + PILLAR.x + 0.8;
    addSolid(new THREE.Vector3(beamWidth, BEAM_HEIGHT, PILLAR.z + 0.4), 0, PILLAR.y + BEAM_HEIGHT / 2);

    const logo = createCmcLogo(LOGO_RADIUS);
    logo.position.set(0, PILLAR.y + BEAM_HEIGHT + LOGO_RADIUS, z);
    scene.add(logo);

    const canvas = document.createElement('canvas');
    canvas.width = SIGN.x * PIXELS_PER_METER;
    canvas.height = SIGN.y * PIXELS_PER_METER;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    const face = new THREE.MeshBasicMaterial({ map: this.texture });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(...SIGN), [stone, stone, stone, stone, face, face]);
    sign.position.set(0, PILLAR.y - SIGN.y / 2, z);
    sign.castShadow = true;
    scene.add(sign);
    language.follow(() => this.draw());
  }

  show(index: FearGreed) {
    this.index = index;
    this.draw();
  }

  private draw() {
    const { index } = this;
    const { messages, locales } = language;
    const color = index ? `#${fearGreedColor(index.value).toString(16).padStart(6, '0')}` : WHITE;
    const { width, height } = this.context.canvas;
    this.context.fillStyle = NIGHT;
    this.context.fillRect(0, 0, width, height);
    this.write(messages.fearGreed, 0.15, 72, WHITE);
    this.write(index ? Math.round(index.value).toLocaleString(locales) : '…', 0.49, 150, color);
    this.write(index ? labelText(index.label) : messages.loading, 0.79, 54, color);
    this.write(messages.data, 0.93, 26, GRAY);
    this.texture.needsUpdate = true;
  }

  /** A centered line; `y`: its middle, from 0 (top) to 1. */
  private write(text: string, y: number, fontSize: number, color: string) {
    const { width, height } = this.context.canvas;
    setFont(this.context, text, fontSize, 800);
    this.context.fillStyle = color;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
    this.context.fillText(text, width / 2, y * height, width * 0.94);
  }
}
