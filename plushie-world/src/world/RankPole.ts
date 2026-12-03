import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { Block } from './layout.ts';

const PIXELS = 256;
const POLE_WIDTH = 0.2;
const POLE_COLOR = 0x8a5a3b;
const BOARD = '#10263a';
const GOLD = '#f5b301';
const WHITE = '#ffffff';

/** A pole with a sign on its top: a coin's rank, readable from the four sides. */
export class RankPole {
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private text = '…';

  /** `block`: the whole pole, its sign included. */
  constructor(parent: THREE.Object3D, physics: PhysicsSystem | null, block: Block) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;

    const wood = new THREE.MeshLambertMaterial({ color: POLE_COLOR });
    const side = new THREE.MeshBasicMaterial({ map: this.texture });
    const top = new THREE.MeshLambertMaterial({ color: block.color });
    const [signWidth, height] = block.size;
    const poleSize = new THREE.Vector3(POLE_WIDTH, height - signWidth, POLE_WIDTH);
    const signSize = new THREE.Vector3(signWidth, signWidth, signWidth);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(...poleSize), wood);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(...signSize), [side, side, top, top, side, side]);
    pole.position.set(block.position[0], poleSize.y / 2, block.position[2]);
    sign.position.set(block.position[0], height - signWidth / 2, block.position[2]);
    for (const mesh of [pole, sign]) {
      mesh.castShadow = true;
      parent.add(mesh);
    }
    physics?.addFixedBox(pole.position, poleSize);
    physics?.addFixedBox(sign.position, signSize);
    this.draw();
  }

  /** Null: it has none. */
  show(rank: number | null) {
    this.text = rank === null ? '–' : `#${rank.toLocaleString(language.locales)}`;
    this.draw();
  }

  /** In the player's language, once it changed. */
  redraw() {
    this.draw();
  }

  private draw() {
    const { context } = this;
    context.fillStyle = BOARD;
    context.fillRect(0, 0, PIXELS, PIXELS);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    this.write(language.messages.rank, 0.2, 44, WHITE);
    this.write(this.text, 0.6, 130, GOLD);
    this.texture.needsUpdate = true;
  }

  /** A centered line; `y`: its middle, from 0 (top) to 1. */
  private write(text: string, y: number, fontSize: number, color: string) {
    setFont(this.context, text, fontSize, 800);
    this.context.fillStyle = color;
    this.context.fillText(text, PIXELS / 2, y * PIXELS, PIXELS * 0.88);
  }
}
