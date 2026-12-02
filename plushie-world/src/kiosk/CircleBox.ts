import * as THREE from 'three';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import { PLAYER_RADIUS } from '../player/PlayerController.ts';
import type { CoinStand } from '../world/CoinStand.ts';
import { rankPoleOf, type Block } from '../world/layout.ts';

/** Seconds to come, and how high it flies on the way. */
const FLIGHT_TIME = 1.4;
const FLIGHT_HEIGHT = 6;
/** Where the boxes that are not in the world come from. */
const SKY = new THREE.Vector3(0, 40, 0);

/** The box of a coin that comes to the middle of the circle, where it is solid, once the player is out of it. */
export class CircleBox {
  readonly object = new THREE.Group();
  private readonly physics: PhysicsSystem;
  private readonly start: THREE.Vector3;
  /** What is solid there. */
  private readonly blocks: Pick<Block, 'position' | 'size'>[];
  private bodies: RigidBody[] = [];
  private time = 0;

  /** A copy of a stand of the world, from where it stands. They share their materials: prices and links stay up to date. */
  static copyOf(scene: THREE.Scene, physics: PhysicsSystem, stand: Pick<CoinStand, 'block' | 'object'>): CircleBox {
    const copy = stand.object.clone();
    const [x, , z] = stand.block.position;
    copy.position.set(-x, 0, -z);
    return new CircleBox(scene, physics, copy, stand, new THREE.Vector3(x, 0, z));
  }

  /** A stand made for the circle, from the sky. */
  static fromSky(scene: THREE.Scene, physics: PhysicsSystem, stand: Pick<CoinStand, 'block' | 'object'>): CircleBox {
    return new CircleBox(scene, physics, stand.object, stand, SKY);
  }

  private constructor(
    scene: THREE.Scene,
    physics: PhysicsSystem,
    content: THREE.Object3D,
    { block }: Pick<CoinStand, 'block'>,
    start: THREE.Vector3
  ) {
    this.physics = physics;
    this.start = start;
    const [x, , z] = block.position;
    this.blocks = [block, rankPoleOf(block)].map(({ position, size }) => ({
      position: [position[0] - x, position[1], position[2] - z],
      size,
    }));
    this.object.add(content);
    this.object.position.copy(start);
    scene.add(this.object);
  }

  /** `feet`: the player's. */
  update(deltaTime: number, feet: THREE.Vector3) {
    if (this.time < FLIGHT_TIME) this.fly(deltaTime);
    else if (this.bodies.length === 0 && !this.blocks.some((block) => isOver(block, feet))) this.becomeSolid();
  }

  remove() {
    this.object.removeFromParent();
    for (const body of this.bodies) this.physics.removeBody(body);
  }

  private fly(deltaTime: number) {
    this.time = Math.min(FLIGHT_TIME, this.time + deltaTime);
    const progress = THREE.MathUtils.smoothstep(this.time, 0, FLIGHT_TIME);
    this.object.position.copy(this.start).multiplyScalar(1 - progress);
    this.object.position.y += FLIGHT_HEIGHT * Math.sin(Math.PI * progress);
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
