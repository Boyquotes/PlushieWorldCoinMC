import * as THREE from 'three';
import type { DroppedCoin } from '../../shared/CoinDrops.ts';
import { PLAYER_HEIGHT } from '../player/PlayerController.ts';
import { COIN_PLACES } from '../world/coinPlaces.ts';

const GOLD = 0xf5b301;
const DROP_GOLD = 0xffcb2b;
/** Half the plushie's height. */
const DIAMETER = PLAYER_HEIGHT / 2;
const THICKNESS = 0.14;
/** Between the ground and the coin's lowest point. */
const HOVER = 0.25;
const BOB = 0.12;
const SPIN_SPEED = 2;
/** From the middle of the player to the middle of the coin. */
const TAKE_DISTANCE = 1.3;
/** Gravity and bounce for arrival coins raining from the sky. */
const DROP_GRAVITY = 24;
const DROP_BOUNCE = 0.42;
const DROP_SETTLE_SPEED = 1.3;
const MAX_DROP_MESHES = 256;

interface DropVisual {
  slot: number;
  x: number;
  restY: number;
  z: number;
  y: number;
  vy: number;
  delay: number;
  landed: boolean;
  hidden: boolean;
}

/** The coins in the world, turning over the ground, plus arrival coins falling from the sky. */
export class CoinField {
  private readonly mesh: THREE.InstancedMesh;
  private readonly dropMesh: THREE.InstancedMesh;
  private readonly hidden = new Set<number>();
  private readonly drops = new Map<number, DropVisual>();
  private nextDropSlot = 0;
  private time = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.CylinderGeometry(DIAMETER / 2, DIAMETER / 2, THICKNESS, 20).rotateX(Math.PI / 2);
    const material = new THREE.MeshLambertMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.3 });
    this.mesh = new THREE.InstancedMesh(geometry, material, COIN_PLACES.length);
    this.mesh.castShadow = true;
    // They are all over the world.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.mesh.count = 0;

    const dropMaterial = new THREE.MeshLambertMaterial({ color: DROP_GOLD, emissive: DROP_GOLD, emissiveIntensity: 0.42 });
    this.dropMesh = new THREE.InstancedMesh(geometry, dropMaterial, MAX_DROP_MESHES);
    this.dropMesh.castShadow = true;
    this.dropMesh.frustumCulled = false;
    scene.add(this.dropMesh);
    this.dropMesh.count = 0;
  }

  /** That many static coins, all to be taken. */
  fill(coinCount: number) {
    this.mesh.count = coinCount;
    this.hidden.clear();
  }

  hide(coin: number) {
    this.hidden.add(coin);
  }

  show(coin: number) {
    this.hidden.delete(coin);
  }

  /** Adds falling arrival coins that rain down from the sky and bounce onto the ground. */
  addDrops(coins: readonly DroppedCoin[]) {
    for (const coin of coins) {
      if (this.drops.has(coin.id) || this.nextDropSlot >= MAX_DROP_MESHES) continue;
      const restY = coin.y + HOVER + DIAMETER / 2;
      const landed = coin.dropHeight <= 0;
      const slot = this.nextDropSlot++;
      this.drops.set(coin.id, {
        slot,
        x: coin.x,
        restY,
        z: coin.z,
        y: landed ? restY : restY + coin.dropHeight,
        vy: 0,
        delay: landed ? 0 : coin.delay,
        landed,
        hidden: false,
      });
    }
    this.dropMesh.count = this.nextDropSlot;
  }

  hideDrop(id: number) {
    const drop = this.drops.get(id);
    if (drop) drop.hidden = true;
  }

  showDrop(id: number) {
    const drop = this.drops.get(id);
    if (!drop) return;
    drop.hidden = false;
    drop.y = drop.restY;
    drop.vy = 0;
    drop.delay = 0;
    drop.landed = true;
  }

  clearDrops() {
    this.drops.clear();
    this.nextDropSlot = 0;
    this.dropMesh.count = 0;
  }

  dropCenter(id: number): THREE.Vector3 | null {
    const drop = this.drops.get(id);
    return drop ? new THREE.Vector3(drop.x, drop.y, drop.z) : null;
  }

  isDropAirborne(id: number): boolean {
    const drop = this.drops.get(id);
    return drop ? !drop.landed : false;
  }

  /** The static coins a player standing there touches. */
  touchedFrom(feet: THREE.Vector3): number[] {
    const middle = feet.clone().setY(feet.y + PLAYER_HEIGHT / 2);
    return this.coins.filter(
      (coin) => !this.hidden.has(coin) && coinCenter(coin).distanceTo(middle) < TAKE_DISTANCE
    );
  }

  /** The falling/landed arrival coins a player standing there touches (can even catch mid-air!). */
  touchedDropsFrom(feet: THREE.Vector3): number[] {
    const middle = feet.clone().setY(feet.y + PLAYER_HEIGHT / 2);
    const touched: number[] = [];
    for (const [id, drop] of this.drops) {
      if (drop.hidden || drop.delay > 0) continue;
      if (Math.hypot(drop.x - middle.x, drop.y - middle.y, drop.z - middle.z) < TAKE_DISTANCE) {
        touched.push(id);
      }
    }
    return touched;
  }

  update(deltaTime: number) {
    this.time += deltaTime;
    const matrix = new THREE.Matrix4();
    for (const coin of this.coins) {
      const turn = this.time * SPIN_SPEED + coin;
      const center = coinCenter(coin);
      center.y += Math.sin(turn) * BOB;
      matrix.makeRotationY(turn).setPosition(center);
      if (this.hidden.has(coin)) matrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(coin, matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.dropMesh.count === 0) return;
    for (const [id, drop] of this.drops) {
      if (drop.hidden) {
        matrix.makeScale(0, 0, 0);
        this.dropMesh.setMatrixAt(drop.slot, matrix);
        continue;
      }
      if (!drop.landed) {
        if (drop.delay > 0) {
          drop.delay = Math.max(0, drop.delay - deltaTime);
          matrix.makeScale(0, 0, 0);
          this.dropMesh.setMatrixAt(drop.slot, matrix);
          continue;
        }
        drop.vy -= DROP_GRAVITY * deltaTime;
        drop.y += drop.vy * deltaTime;
        if (drop.y <= drop.restY) {
          drop.y = drop.restY;
          drop.vy = -drop.vy * DROP_BOUNCE;
          if (drop.vy < DROP_SETTLE_SPEED) {
            drop.vy = 0;
            drop.landed = true;
          }
        }
        const spin = this.time * SPIN_SPEED * 3 + id;
        matrix.makeRotationY(spin).setPosition(drop.x, drop.y, drop.z);
        this.dropMesh.setMatrixAt(drop.slot, matrix);
        continue;
      }
      const turn = this.time * SPIN_SPEED + id;
      matrix.makeRotationY(turn).setPosition(drop.x, drop.restY + Math.sin(turn) * BOB, drop.z);
      this.dropMesh.setMatrixAt(drop.slot, matrix);
    }
    this.dropMesh.instanceMatrix.needsUpdate = true;
  }

  private get coins(): number[] {
    return Array.from({ length: this.mesh.count }, (_, coin) => coin);
  }
}

export function coinCenter(coin: number): THREE.Vector3 {
  const [x, y, z] = COIN_PLACES[coin];
  return new THREE.Vector3(x, y + HOVER + DIAMETER / 2, z);
}
