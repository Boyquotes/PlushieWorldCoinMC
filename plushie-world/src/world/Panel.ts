import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import { formatChange } from '../market/format.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { PanelPlace } from './layout.ts';

const FRAME_COLOR = 0x8a5a3b;
const PIXELS_PER_METER = 190;
const CORNER = 14;

export const NIGHT = '#10263a';
export const ROW = '#1a3550';
export const GRID = '#2a4560';
export const GRAY = '#8fa3b3';
export const WHITE = '#ffffff';
export const BLUE = '#2f7fb8';
export const GOLD = '#f5b301';
export const CORAL = '#f0876a';
export const GREEN = '#3ddc84';
export const RED = '#ff6b6b';

/** In pixels: around the panel, and below for the source. */
export const MARGIN = 34;
export const FOOTER = 56;

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A wooden panel standing on the ground, with a picture drawn on its front: again at each change of language. */
export abstract class Panel {
  readonly mesh: THREE.Mesh;
  protected readonly context: CanvasRenderingContext2D;
  /** In pixels. */
  protected readonly width: number;
  protected readonly height: number;
  private readonly texture: THREE.CanvasTexture;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, { position, size, yaw }: PanelPlace) {
    const canvas = document.createElement('canvas');
    this.width = canvas.width = size[0] * PIXELS_PER_METER;
    this.height = canvas.height = size[1] * PIXELS_PER_METER;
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
  }

  /** What is on it, over its background and its source. */
  protected abstract drawContent(): void;

  protected draw() {
    this.context.fillStyle = NIGHT;
    this.context.fillRect(0, 0, this.width, this.height);
    this.drawContent();
    this.write(language.messages.data, MARGIN, this.height - FOOTER / 2, 26, GRAY, 'left', this.width / 2 - MARGIN - 8);
    this.texture.needsUpdate = true;
  }

  /** Across from the source. */
  protected writeNote(text: string) {
    this.write(text, this.width - MARGIN, this.height - FOOTER / 2, 26, GRAY, 'right', this.width / 2 - MARGIN - 8);
  }

  /** In the middle: there is nothing to show yet. */
  protected writeMissing(isLoading: boolean, middle = this.height / 2) {
    const { messages } = language;
    this.write(isLoading ? messages.loading : messages.noData, this.width / 2, middle, 40, GRAY, 'center');
  }

  protected drawLine(y: number) {
    this.context.fillStyle = GRID;
    this.context.fillRect(MARGIN, y - 1, this.width - 2 * MARGIN, 2);
  }

  /** `y`: the middle of the line. */
  protected write(text: string, x: number, y: number, fontSize: number, color: string, align: CanvasTextAlign, maxWidth?: number) {
    setFont(this.context, text, fontSize);
    this.context.fillStyle = color;
    this.context.textAlign = align;
    this.context.textBaseline = 'middle';
    this.context.fillText(text, x, y, maxWidth);
  }

  /** A change over 24 hours in green or red, on the right of `right`. */
  protected writeChange(change: number | null, right: number, y: number, fontSize: number, maxWidth: number) {
    if (change !== null) this.write(formatChange(change), right, y, fontSize, change >= 0 ? GREEN : RED, 'right', maxWidth);
  }

  protected fillRounded({ x, y, width, height }: Area, color: string) {
    this.context.fillStyle = color;
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, Math.min(CORNER, height / 2, width / 2));
    this.context.fill();
  }

  /** A bar in two colors, the first one's share from 0 to 1. */
  protected drawShares(area: Area, share: number, colors: readonly [string, string]) {
    const { context } = this;
    context.save();
    context.beginPath();
    context.roundRect(area.x, area.y, area.width, area.height, Math.min(CORNER, area.height / 2));
    context.clip();
    const first = area.width * Math.min(1, Math.max(0, share));
    context.fillStyle = colors[0];
    context.fillRect(area.x, area.y, first, area.height);
    context.fillStyle = colors[1];
    context.fillRect(area.x + first, area.y, area.width - first, area.height);
    context.restore();
  }
}
