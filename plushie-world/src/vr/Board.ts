import * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';

/** A flat picture in the world, drawn on a canvas, seen through everything. */
export class Board {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly context: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  private readonly texture: THREE.CanvasTexture;

  /** In meters, then how many pixels for each. */
  constructor(width: number, height: number, pixelsPerMeter: number) {
    const canvas = document.createElement('canvas');
    this.width = canvas.width = Math.round(width * pixelsPerMeter);
    this.height = canvas.height = Math.round(height * pixelsPerMeter);
    this.context = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, fog: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  /** Draws it all again: first a rounded background. */
  draw(background: string, drawContent: () => void) {
    this.context.clearRect(0, 0, this.width, this.height);
    this.fillRect(0, 0, this.width, this.height, background, 24);
    drawContent();
    this.texture.needsUpdate = true;
  }

  fillRect(x: number, y: number, width: number, height: number, color: string, radius = 12) {
    this.context.fillStyle = color;
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, radius);
    this.context.fill();
  }

  /** On one line, centered there. */
  write(text: string, x: number, y: number, fontSize: number, color: string, maxWidth: number) {
    setFont(this.context, text, fontSize);
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
    this.context.fillStyle = color;
    this.context.fillText(text, x, y, maxWidth);
  }
}
