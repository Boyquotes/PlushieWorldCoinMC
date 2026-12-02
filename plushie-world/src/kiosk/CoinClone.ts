import * as THREE from 'three';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import type { CoinStand } from '../world/CoinStand.ts';
import { PLAYER_RADIUS } from '../player/PlayerController.ts';
import { rankPoleOf, type Block } from '../world/layout.ts';

/** Seconds to come, and how high it flies on the way. */
const FLIGHT_TIME = 1.4;
const FLIGHT_HEIGHT = 6;

/** A copy of a coin's stand that flies to the middle of the circle, where it is solid, once the player is out of it. */
export class CoinClone {
  readonly object = new THREE.Group();
  private readonly physics: PhysicsSystem;
  private readonly start: THREE.Vector3;
  /** What is solid there, its middle relative to the stand's place. */
  private readonly blocks: Pick<Block, 'position' | 'size'>[];
  private bodies: RigidBody[] = [];
  private time = 0;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, stand: Pick<CoinStand, 'block' | 'object'>) {
    this.physics = physics;
    // The copies share the materials: the price, the rank, and the links stay up to date.
    const copy = stand.object.clone();
    const [x, , z] = stand.block.position;
    copy.position.set(-x, 0, -z);
    this.object.add(copy);
    this.start = new THREE.Vector3(x, 0, z);
    this.blocks = [stand.block, rankPoleOf(stand.block)].map(({ position, size }) => ({
      position: [position[0] - x, position[1], position[2] - z],
      size,
    }));
    this.object.position.copy(this.start);
    scene.add(this.object);
  }

  /** `feet`: the player's. */
  update(deltaTime: number, feet: THREE.Vector3) {
    if (this.time < FLIGHT_TIME) this.fly(deltaTime);
    else if (this.bodies.length === 0 && !this.blocks.some((block) => isOver(block, feet))) this.becomeSolid();
  }

  /** What is drawn is the stand's: nothing else to free. */
  remove() {
    this.object.removeFromParent();
    for (const body of this.bodies) this.physics.removeBody(body);
  }

  private fly(deltaTime: number) {
    this.time = Math.min(FLIGHT_TIME, this.time + deltaTime);
    const progress = THREE.MathUtils.smoothstep(this.time, 0, FLIGHT_TIME);
    this.object.position.copy(this.start).multiplyScalar(1 - progress);
    this.object.position.y = FLIGHT_HEIGHT * Math.sin(Math.PI * progress);
  }

  private becomeSolid() {
    this.bodies = this.blocks.map(({ position, size }) =>
      this.physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size))
    );
  }
}

/** Whether a player there would be in this block, or above it. */
function isOver({ position, size }: Pick<Block, 'position' | 'size'>, feet: THREE.Vector3): boolean {
  return (
    Math.abs(feet.x - position[0]) < size[0] / 2 + PLAYER_RADIUS &&
    Math.abs(feet.z - position[2]) < size[2] / 2 + PLAYER_RADIUS
  );
}
