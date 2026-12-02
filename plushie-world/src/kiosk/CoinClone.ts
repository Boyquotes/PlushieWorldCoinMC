import * as THREE from 'three';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import type { CoinStand } from '../world/CoinStand.ts';

const SCALE = 0.8;
/** From the player. */
const DISTANCE = 6;
/** It floats this high, so that the player's own head does not hide it. */
const LIFT = 1.3;
/** Free ground needed on each side of the middle, and height at which obstacles are looked for. */
const HALF_WIDTH = 2;
const CHECK_HEIGHT = 0.7;
/** Seconds to come, and how high it flies on the way. */
const FLIGHT_TIME = 1.4;
const FLIGHT_HEIGHT = 6;
/** Turned a little, to show its links beside its price. */
const LINKS_TURN = 0.45;
/** Directions tried around the player until one is free. */
const TURNS = [0, 1, -1, 2, -2, 3, -3, 4].map((eighths) => (eighths * Math.PI) / 4);

const UP = new THREE.Vector3(0, 1, 0);

/** A copy of a coin's stand that comes to the player: only they see it, and it stops nobody. */
export class CoinClone {
  readonly stand: CoinStand;
  readonly object = new THREE.Group();
  private readonly start: THREE.Vector3;
  private readonly end: THREE.Vector3;
  private time = 0;

  /** `direction`: from the player's feet, across the ground. */
  constructor(scene: THREE.Scene, stand: CoinStand, feet: THREE.Vector3, direction: THREE.Vector3) {
    this.stand = stand;
    // The copies share the materials: the price, the rank, and the links stay up to date.
    const copy = stand.object.clone();
    const [x, , z] = stand.block.position;
    copy.position.set(-x, 0, -z);
    this.object.add(copy);
    this.start = new THREE.Vector3(x, 0, z);
    this.end = feet.clone().addScaledVector(direction, DISTANCE).addScaledVector(UP, LIFT);
    const toPlayer = direction.clone().negate();
    this.object.rotation.y = Math.atan2(toPlayer.x, toPlayer.z) - stand.block.linksFacing * LINKS_TURN;
    scene.add(this.object);
    this.update(0);
  }

  update(deltaTime: number) {
    this.time = Math.min(FLIGHT_TIME, this.time + deltaTime);
    const progress = THREE.MathUtils.smoothstep(this.time, 0, FLIGHT_TIME);
    this.object.position.lerpVectors(this.start, this.end, progress);
    this.object.position.y += FLIGHT_HEIGHT * Math.sin(Math.PI * progress);
    this.object.scale.setScalar(THREE.MathUtils.lerp(1, SCALE, progress));
  }

  /** What it is made of is the stand's: nothing else to free. */
  remove() {
    this.object.removeFromParent();
  }
}

/** Where a clone has room before the player: the nearest turn (around Y) from `direction`, 0 if there is none. */
export function findFreeTurn(physics: PhysicsSystem, feet: THREE.Vector3, direction: THREE.Vector3): number {
  return TURNS.find((turn) => isFree(physics, feet, direction.clone().applyAxisAngle(UP, turn))) ?? 0;
}

function isFree(physics: PhysicsSystem, feet: THREE.Vector3, direction: THREE.Vector3): boolean {
  const side = direction.clone().cross(UP);
  return [-HALF_WIDTH, -HALF_WIDTH / 2, 0, HALF_WIDTH / 2, HALF_WIDTH].every((offset) => {
    const origin = feet.clone().addScaledVector(side, offset).addScaledVector(UP, CHECK_HEIGHT);
    return physics.raycastWorld(origin, direction, DISTANCE + HALF_WIDTH) === null;
  });
}
