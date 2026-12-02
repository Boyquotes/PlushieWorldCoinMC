import * as THREE from 'three';
import { PLAYER_HEIGHT } from '../player/PlayerController.ts';
import { COINS } from '../world/layout.ts';

const GOLD = 0xf5b301;
/** Half the plushie's height. */
const DIAMETER = PLAYER_HEIGHT / 2;
const THICKNESS = 0.14;
/** Between the ground and the coin's lowest point. */
const HOVER = 0.25;
const BOB = 0.12;
const SPIN_SPEED = 2;
/** From the middle of the player to the middle of the coin. */
const TAKE_DISTANCE = 1.3;

/** The coins in the world, turning over the ground: all in one draw call. */
export class CoinField {
  private readonly mesh: THREE.InstancedMesh;
  private readonly hidden = new Set<number>();
  private time = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.CylinderGeometry(DIAMETER / 2, DIAMETER / 2, THICKNESS, 20).rotateX(Math.PI / 2);
    const material = new THREE.MeshLambertMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.3 });
    this.mesh = new THREE.InstancedMesh(geometry, material, COINS.length);
    this.mesh.castShadow = true;
    // They are all over the world.
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.update(0);
  }

  hide(coin: number) {
    this.hidden.add(coin);
  }

  show(coin: number) {
    this.hidden.delete(coin);
  }

  showAll() {
    this.hidden.clear();
  }

  /** The coins a player standing there touches. */
  touchedFrom(feet: THREE.Vector3): number[] {
    const middle = feet.clone().setY(feet.y + PLAYER_HEIGHT / 2);
    return COINS.map((_, coin) => coin).filter(
      (coin) => !this.hidden.has(coin) && coinCenter(coin).distanceTo(middle) < TAKE_DISTANCE
    );
  }

  update(deltaTime: number) {
    this.time += deltaTime;
    const matrix = new THREE.Matrix4();
    COINS.forEach((_, coin) => {
      const turn = this.time * SPIN_SPEED + coin;
      const center = coinCenter(coin);
      center.y += Math.sin(turn) * BOB;
      matrix.makeRotationY(turn).setPosition(center);
      if (this.hidden.has(coin)) matrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(coin, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function coinCenter(coin: number): THREE.Vector3 {
  const [x, y, z] = COINS[coin];
  return new THREE.Vector3(x, y + HOVER + DIAMETER / 2, z);
}
