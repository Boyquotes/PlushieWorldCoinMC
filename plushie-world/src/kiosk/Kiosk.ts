import * as THREE from 'three';
import { fitText } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import type { Messages } from '../i18n/Messages.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { KIOSK } from '../world/layout.ts';

/** How near the player must be to use it. */
const REACH = 4;
const COUNTER_HEIGHT = 1.1;
const SIGN_SIZE = new THREE.Vector3(1.8, 1.1, 0.2);
const PIXELS_PER_METER = 256;
const NIGHT = '#10263a';
const GOLD = '#f5b301';

/** The desk in the middle of the world, with a sign on it that says what it is for. */
export class Kiosk {
  private readonly meshes: THREE.Mesh[];

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    const { position, size, color } = KIOSK;
    const counterSize = new THREE.Vector3(size[0], COUNTER_HEIGHT, size[2]);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(...counterSize), new THREE.MeshLambertMaterial({ color }));
    counter.position.set(position[0], COUNTER_HEIGHT / 2, position[2]);

    const frame = new THREE.MeshLambertMaterial({ color: NIGHT });
    const face = new THREE.MeshBasicMaterial({ map: this.createSign() });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(...SIGN_SIZE), [frame, frame, frame, frame, face, face]);
    sign.position.set(position[0], size[1] - SIGN_SIZE.y / 2, position[2]);

    this.meshes = [counter, sign];
    for (const mesh of this.meshes) {
      mesh.castShadow = true;
      scene.add(mesh);
    }
    physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size));
  }

  /** Whether a ray meets it. */
  isAt(raycaster: THREE.Raycaster): boolean {
    return raycaster.intersectObjects(this.meshes, false).length > 0;
  }

  isNear(feet: THREE.Vector3): boolean {
    const [x, , z] = KIOSK.position;
    return Math.hypot(feet.x - x, feet.z - z) < REACH && feet.y < KIOSK.size[1];
  }

  private createSign(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = SIGN_SIZE.x * PIXELS_PER_METER;
    canvas.height = SIGN_SIZE.y * PIXELS_PER_METER;
    const context = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    language.follow(({ messages }) => {
      drawSign(context, messages);
      texture.needsUpdate = true;
    });
    return texture;
  }
}

function drawSign(context: CanvasRenderingContext2D, { findCrypto, pressHere }: Messages) {
  const { width, height } = context.canvas;
  context.fillStyle = NIGHT;
  context.fillRect(0, 0, width, height);
  // It looks like the button it is.
  context.fillStyle = GOLD;
  context.beginPath();
  context.roundRect(width * 0.14, height * 0.67, width * 0.72, height * 0.25, 18);
  context.fill();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const write = (text: string, y: number, maxWidth: number, maxHeight: number, size: number, color: string) => {
    const { lines, lineHeight } = fitText(context, text, width * maxWidth, height * maxHeight, size, 800);
    context.fillStyle = color;
    lines.forEach((line, index) => {
      context.fillText(line, width / 2, height * y + (index - (lines.length - 1) / 2) * lineHeight, width * maxWidth);
    });
  };
  write(findCrypto, 0.34, 0.9, 0.6, 76, GOLD);
  write(pressHere, 0.8, 0.66, 0.25, 46, NIGHT);
}
