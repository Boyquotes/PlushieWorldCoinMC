import * as THREE from 'three';
import type { DroppedCoin } from '../../shared/CoinDrops.ts';
import { loadLogoImage } from '../market/logos.ts';
import { PLAYER_HEIGHT } from '../player/PlayerController.ts';
import { COIN_PLACES } from '../world/coinPlaces.ts';
import { COIN_DIAMETER, createCoinAssets, type CoinAssets } from './coinModel.ts';

/** Between the ground and the coin's lowest point. */
const HOVER = 0.25;
const BOB = 0.12;
const SPIN_SPEED = 2;
/** Subtle coin-toss wobble while an arrival coin falls through the sky (radians). */
const DROP_TILT = 0.26;
/** From the middle of the player to the middle of the coin. */
const TAKE_DISTANCE = 1.3;
/** Gravity and bounce for arrival coins raining from the sky. */
const DROP_GRAVITY = 24;
const DROP_BOUNCE = 0.42;
const DROP_SETTLE_SPEED = 1.3;
const MAX_DROP_MESHES = 256;

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);

interface DropVisual {
  slot: number;
  variant: number;
  x: number;
  restY: number;
  z: number;
  y: number;
  vy: number;
  delay: number;
  landed: boolean;
  hidden: boolean;
}

/**
 * Draws random indices from a Fisher-Yates shuffled bag so every round and coin shower
 * is genuinely random while representing all cryptos on the map.
 */
class VariantBag {
  private readonly count: number;
  private readonly random: () => number;
  private pool: number[] = [];

  constructor(count: number, random: () => number = Math.random) {
    this.count = Math.max(1, count);
    this.random = random;
  }

  next(): number {
    if (this.pool.length === 0) {
      this.pool = Array.from({ length: this.count }, (_, index) => index);
      for (let i = this.pool.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.pool[i], this.pool[j]] = [this.pool[j], this.pool[i]];
      }
    }
    return this.pool.pop()!;
  }
}

/** The coins in the world, turning over the ground, plus arrival coins falling from the sky. */
export class CoinField {
  private readonly assets: CoinAssets;
  private readonly bodyMesh: THREE.InstancedMesh;
  private readonly dropBodyMesh: THREE.InstancedMesh;
  private readonly faceMeshes: readonly THREE.InstancedMesh[];
  private readonly faceCounts: Int32Array;
  private readonly staticVariants: number[] = [];
  private readonly variantBag: VariantBag;
  private readonly hidden = new Set<number>();
  private readonly drops = new Map<number, DropVisual>();
  private readonly life = new AbortController();
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private nextDropSlot = 0;
  private logosStarted = false;
  private time = 0;

  constructor(scene: THREE.Scene, random: () => number = Math.random) {
    this.assets = createCoinAssets();
    this.variantBag = new VariantBag(this.assets.faces.length, random);

    this.bodyMesh = new THREE.InstancedMesh(this.assets.bodyGeometry, this.assets.bodyMaterial, COIN_PLACES.length);
    this.bodyMesh.castShadow = true;
    // They are all over the world.
    this.bodyMesh.frustumCulled = false;
    scene.add(this.bodyMesh);
    this.bodyMesh.count = 0;

    this.dropBodyMesh = new THREE.InstancedMesh(
      this.assets.bodyGeometry,
      this.assets.dropBodyMaterial,
      MAX_DROP_MESHES
    );
    this.dropBodyMesh.castShadow = true;
    this.dropBodyMesh.frustumCulled = false;
    scene.add(this.dropBodyMesh);
    this.dropBodyMesh.count = 0;

    const maxFacesPerVariant = COIN_PLACES.length + MAX_DROP_MESHES;
    this.faceMeshes = this.assets.faces.map(({ material }) => {
      const mesh = new THREE.InstancedMesh(this.assets.faceGeometry, material, maxFacesPerVariant);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    });
    this.faceCounts = new Int32Array(this.faceMeshes.length);
  }

  /** Loads the official logos of all cryptos present on the map and inlays them onto the coin faces. */
  loadLogos() {
    if (this.logosStarted) return;
    this.logosStarted = true;
    const { signal } = this.life;
    for (const face of this.assets.faces) {
      void loadLogoImage(face.variant.id, signal).then((image) => {
        if (image && !signal.aborted) face.setLogo(image);
      });
    }
  }

  /** Replaces the logo image for a specific map crypto on every coin bearing it. */
  setCryptoLogo(coinId: number, image: CanvasImageSource) {
    const face = this.assets.faces.find(({ variant }) => variant.id === coinId);
    face?.setLogo(image);
  }

  /** That many static coins, all to be taken, each randomly stamped with one of the map's cryptos. */
  fill(coinCount: number) {
    this.bodyMesh.count = coinCount;
    this.hidden.clear();
    this.staticVariants.length = coinCount;
    for (let coin = 0; coin < coinCount; coin++) {
      this.staticVariants[coin] = this.variantBag.next();
    }
  }

  hide(coin: number) {
    this.hidden.add(coin);
  }

  show(coin: number) {
    this.hidden.delete(coin);
  }

  /** The CoinMarketCap id stamped on this static coin, or null if out of range. */
  cryptoIdOf(coin: number): number | null {
    const variant = this.staticVariants[coin];
    return variant === undefined ? null : (this.assets.faces[variant]?.variant.id ?? null);
  }

  /** The CoinMarketCap id stamped on this dropped coin, or null if unknown. */
  dropCryptoIdOf(id: number): number | null {
    const drop = this.drops.get(id);
    return drop ? (this.assets.faces[drop.variant]?.variant.id ?? null) : null;
  }

  /** Adds falling arrival coins that rain down from the sky and bounce onto the ground. */
  addDrops(coins: readonly DroppedCoin[]) {
    for (const coin of coins) {
      if (this.drops.has(coin.id) || this.nextDropSlot >= MAX_DROP_MESHES) continue;
      const restY = coin.y + HOVER + COIN_DIAMETER / 2;
      const landed = coin.dropHeight <= 0;
      const slot = this.nextDropSlot++;
      this.drops.set(coin.id, {
        slot,
        variant: this.variantBag.next(),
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
    this.dropBodyMesh.count = this.nextDropSlot;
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
    this.dropBodyMesh.count = 0;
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
    this.faceCounts.fill(0);

    const staticCount = this.bodyMesh.count;
    for (let coin = 0; coin < staticCount; coin++) {
      if (this.hidden.has(coin)) {
        this.bodyMesh.setMatrixAt(coin, ZERO_MATRIX);
        continue;
      }
      const turn = this.time * SPIN_SPEED + coin;
      const [x, y, z] = COIN_PLACES[coin];
      const bobY = y + HOVER + COIN_DIAMETER / 2 + Math.sin(turn) * BOB;
      this.matrix.makeRotationY(turn).setPosition(x, bobY, z);
      this.bodyMesh.setMatrixAt(coin, this.matrix);
      this.pushFaceInstance(this.staticVariants[coin] ?? 0, this.matrix);
    }
    this.bodyMesh.instanceMatrix.needsUpdate = true;

    if (this.dropBodyMesh.count > 0) {
      for (const [id, drop] of this.drops) {
        if (drop.hidden) {
          this.dropBodyMesh.setMatrixAt(drop.slot, ZERO_MATRIX);
          continue;
        }
        if (!drop.landed) {
          if (drop.delay > 0) {
            drop.delay = Math.max(0, drop.delay - deltaTime);
            this.dropBodyMesh.setMatrixAt(drop.slot, ZERO_MATRIX);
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
          const wobble = Math.sin(spin * 0.65) * DROP_TILT;
          this.euler.set(wobble * 0.5, spin, wobble);
          this.quaternion.setFromEuler(this.euler);
          this.position.set(drop.x, drop.y, drop.z);
          this.matrix.compose(this.position, this.quaternion, UNIT_SCALE);
          this.dropBodyMesh.setMatrixAt(drop.slot, this.matrix);
          this.pushFaceInstance(drop.variant, this.matrix);
          continue;
        }
        const turn = this.time * SPIN_SPEED + id;
        this.matrix.makeRotationY(turn).setPosition(drop.x, drop.restY + Math.sin(turn) * BOB, drop.z);
        this.dropBodyMesh.setMatrixAt(drop.slot, this.matrix);
        this.pushFaceInstance(drop.variant, this.matrix);
      }
      this.dropBodyMesh.instanceMatrix.needsUpdate = true;
    }

    for (let variant = 0; variant < this.faceMeshes.length; variant++) {
      const mesh = this.faceMeshes[variant];
      const count = this.faceCounts[variant];
      mesh.count = count;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.life.abort();
    this.bodyMesh.removeFromParent();
    this.dropBodyMesh.removeFromParent();
    for (const mesh of this.faceMeshes) mesh.removeFromParent();
    this.assets.dispose();
  }

  private pushFaceInstance(variant: number, matrix: THREE.Matrix4) {
    const mesh = this.faceMeshes[variant];
    if (!mesh) return;
    const slot = this.faceCounts[variant]++;
    mesh.setMatrixAt(slot, matrix);
  }

  private get coins(): number[] {
    return Array.from({ length: this.bodyMesh.count }, (_, coin) => coin);
  }
}

export function coinCenter(coin: number): THREE.Vector3 {
  const [x, y, z] = COIN_PLACES[coin];
  return new THREE.Vector3(x, y + HOVER + COIN_DIAMETER / 2, z);
}
