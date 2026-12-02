import * as THREE from 'three';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { KIOSK } from '../world/layout.ts';

/** How near the player must be to use it. */
const REACH = 3;
const COUNTER_HEIGHT = 1.1;
const SIGN_SIZE = new THREE.Vector3(1.8, 1.1, 0.2);
const PIXELS_PER_METER = 256;
const NIGHT = '#10263a';
const GOLD = '#f5b301';
const WHITE = '#ffffff';

/** The desk in the middle of the world, with a sign on it that says what it is for. */
export class Kiosk {
  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    const { position, size, color } = KIOSK;
    const counterSize = new THREE.Vector3(size[0], COUNTER_HEIGHT, size[2]);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(...counterSize), new THREE.MeshLambertMaterial({ color }));
    counter.position.set(position[0], COUNTER_HEIGHT / 2, position[2]);

    const frame = new THREE.MeshLambertMaterial({ color: NIGHT });
    const face = new THREE.MeshBasicMaterial({ map: createSign() });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(...SIGN_SIZE), [frame, frame, frame, frame, face, face]);
    sign.position.set(position[0], size[1] - SIGN_SIZE.y / 2, position[2]);

    for (const mesh of [counter, sign]) {
      mesh.castShadow = true;
      scene.add(mesh);
    }
    physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size));
  }

  isNear(feet: THREE.Vector3): boolean {
    const [x, , z] = KIOSK.position;
    return Math.hypot(feet.x - x, feet.z - z) < REACH && feet.y < KIOSK.size[1];
  }
}

function createSign(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = SIGN_SIZE.x * PIXELS_PER_METER;
  canvas.height = SIGN_SIZE.y * PIXELS_PER_METER;
  const context = canvas.getContext('2d')!;
  context.fillStyle = NIGHT;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const write = (text: string, y: number, fontSize: number, color: string) => {
    context.font = `800 ${fontSize}px system-ui, sans-serif`;
    context.fillStyle = color;
    context.fillText(text, canvas.width / 2, y * canvas.height, canvas.width * 0.9);
  };
  write('FIND', 0.22, 62, WHITE);
  write('A CRYPTO', 0.5, 80, GOLD);
  write('Press Enter', 0.8, 42, WHITE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
