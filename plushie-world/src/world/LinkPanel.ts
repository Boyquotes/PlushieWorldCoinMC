import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import { labelText } from '../i18n/marketText.ts';
import type { Link } from '../market/links.ts';
import type { Block } from './layout.ts';
import type { Press, Pressable } from './Pressable.ts';

const PIXELS = 512;
const PADDING = 24;
const TITLE_HEIGHT = 70;
const ROW_GAP = 8;
const MAX_ROW_HEIGHT = 70;

const BOARD = '#f4f8fb';
const INK = '#10263a';
const BLUE = '#2f7fb8';
const CORAL_AIMED = '#f0876a';
const WHITE = '#ffffff';

/** How far the board stands out of the box, and the share of the box's side it covers. */
const THICKNESS = 0.1;
const COVER = 0.9;

/** Its mesh's name, in a stand and its copies. */
export const LINK_PANEL = 'link-panel';

/** A board with a coin's links on one side of its box: each row is a button. */
export class LinkPanel implements Pressable {
  readonly mesh: THREE.Mesh;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private links: readonly Link[] = [];
  private aimed: Press | null = null;

  /** `facing`: 1 for the box's right side (+X), -1 for its left side. */
  constructor(parent: THREE.Object3D, { position, size }: Block, facing: 1 | -1) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;

    const frame = new THREE.MeshLambertMaterial({ color: BLUE });
    const front = new THREE.MeshBasicMaterial({ map: this.texture });
    const geometry = new THREE.BoxGeometry(size[2] * COVER, size[1] * COVER, THICKNESS);
    this.mesh = new THREE.Mesh(geometry, [frame, frame, frame, frame, front, frame]);
    this.mesh.position.set(...position);
    this.mesh.position.x += (facing * size[0]) / 2;
    this.mesh.rotation.y = (facing * Math.PI) / 2;
    this.mesh.name = LINK_PANEL;
    parent.add(this.mesh);
    this.draw();
  }

  /** In the player's language, once it changed. */
  redraw() {
    this.draw();
  }

  show(links: readonly Link[]) {
    this.links = links;
    this.draw();
  }

  pressAt({ uv, face }: THREE.Intersection): Link | null {
    const onFront = face?.normal.z === 1;
    if (!uv || !onFront) return null;
    const y = (1 - uv.y) * PIXELS;
    const index = this.links.findIndex((_, i) => y >= this.rowTop(i) && y < this.rowTop(i) + this.rowHeight);
    return this.links[index] ?? null;
  }

  setAimed(press: Press | null) {
    if (press === this.aimed) return;
    this.aimed = press;
    this.draw();
  }

  private get rowHeight(): number {
    const available = PIXELS - TITLE_HEIGHT - PADDING;
    return Math.min(MAX_ROW_HEIGHT, available / Math.max(1, this.links.length) - ROW_GAP);
  }

  private rowTop(index: number): number {
    return TITLE_HEIGHT + index * (this.rowHeight + ROW_GAP);
  }

  private draw() {
    const { context, rowHeight } = this;
    context.fillStyle = BOARD;
    context.fillRect(0, 0, PIXELS, PIXELS);
    this.write(this.links.length ? language.messages.links : language.messages.noData, TITLE_HEIGHT / 2, 40, INK);
    this.links.forEach((link, index) => {
      const top = this.rowTop(index);
      context.fillStyle = link === this.aimed ? CORAL_AIMED : BLUE;
      context.fillRect(PADDING, top, PIXELS - 2 * PADDING, rowHeight);
      this.write(labelText(link.label), top + rowHeight / 2, rowHeight * 0.62, WHITE);
    });
    this.texture.needsUpdate = true;
  }

  private write(text: string, y: number, fontSize: number, color: string) {
    setFont(this.context, text, fontSize);
    this.context.fillStyle = color;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
    this.context.fillText(text, PIXELS / 2, y, PIXELS - 2 * PADDING);
  }
}
