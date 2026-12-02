import * as THREE from 'three';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import type { Gait } from './gait.ts';

export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.6;

const WALK_SPEED = 6;
const RUN_SPEED = 13;
const GROUND_ACCELERATION = 80;
const AIR_ACCELERATION = 24;

const JUMP_HEIGHT = 2.4;
/** Seconds to the top of a jump: with the height, it gives the take-off speed and the gravity. */
const JUMP_TIME = 0.465;
const JUMP_SPEED = (2 * JUMP_HEIGHT) / JUMP_TIME;
const GRAVITY = (2 * JUMP_HEIGHT) / (JUMP_TIME * JUMP_TIME);

/** A jump still works this long after walking off an edge. */
const COYOTE_TIME = 0.1;
/** A jump pressed this long before landing happens on landing. */
const JUMP_BUFFER = 0.12;
/** A jump takes off until it rises no faster than this: meanwhile the floor still in reach is not landed on. */
const TAKE_OFF_SPEED = 0.5;

const GROUND_REACH = 0.3;
/** Ground at least this level (the up part of its normal) is walked along at full speed. */
const WALKABLE_SLOPE = 0.5;
/** Contacts keep the body this far off the ground. */
const CONTACT_MARGIN = 0.02;

/** Slower than this is standing still. */
const MOVING_SPEED = 0.3;
const DOWN = new THREE.Vector3(0, -1, 0);

/** What the player wants to do. */
export interface MoveIntent {
  /** Where to go, across the ground: length 0 (stay) to 1 (full speed). */
  direction: THREE.Vector3;
  run: boolean;
  /** Pressed since the last step. */
  jump: boolean;
}

interface GroundContact {
  /** Distance below the capsule, beyond where it rests on ground of this slope. */
  gap: number;
  normal: THREE.Vector3Like;
}

/** A capsule that walks, runs, climbs slopes, and jumps. */
export class PlayerController {
  /** The direction last walked in (0 faces +Z). */
  yaw = 0;
  /** How many times they jumped. */
  jumps = 0;

  private readonly physics: PhysicsSystem;
  private readonly body: RigidBody;
  private readonly velocity = new THREE.Vector3();
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private takingOff = false;

  constructor(physics: PhysicsSystem, spawn: THREE.Vector3) {
    this.physics = physics;
    this.body = physics.addCapsule(PLAYER_HEIGHT, PLAYER_RADIUS, centerAbove(spawn));
  }

  /** The middle of the bottom of the capsule. */
  get feet(): THREE.Vector3 {
    const { x, y, z } = this.body.translation();
    return new THREE.Vector3(x, y - PLAYER_HEIGHT / 2, z);
  }

  get gait(): Gait {
    if (this.coyoteTimer === 0) return 'air';
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed < MOVING_SPEED) return 'idle';
    return speed < (WALK_SPEED + RUN_SPEED) / 2 ? 'walk' : 'run';
  }

  teleport(feet: THREE.Vector3) {
    this.body.setTranslation(centerAbove(feet), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  }

  /** Sets the body's velocity for the next physics step. */
  step(deltaTime: number, intent: MoveIntent) {
    this.velocity.copy(this.body.linvel());
    const ground = this.findGround();
    const climb = ground ? this.climbSpeed(ground) : 0;
    if (this.velocity.y <= Math.max(0, climb) + TAKE_OFF_SPEED) this.takingOff = false;
    const grounded = ground !== null && !this.takingOff;

    this.moveAcross(deltaTime, intent, grounded);

    this.coyoteTimer = grounded ? COYOTE_TIME : Math.max(0, this.coyoteTimer - deltaTime);
    this.jumpBuffer = intent.jump ? JUMP_BUFFER : Math.max(0, this.jumpBuffer - deltaTime);
    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.jump();
    } else if (grounded) {
      // Along the slope, and down onto the ground rather than floating off it.
      const settle = Math.max(0, ground.gap - CONTACT_MARGIN) / deltaTime;
      this.velocity.y = this.climbSpeed(ground) - settle;
    } else {
      this.velocity.y -= GRAVITY * deltaTime;
    }

    this.body.setLinvel(this.velocity, true);
  }

  private jump() {
    this.velocity.y = JUMP_SPEED;
    this.takingOff = true;
    this.jumpBuffer = 0;
    this.coyoteTimer = 0;
    this.jumps++;
  }

  /** Brings the horizontal velocity closer to the wanted one. */
  private moveAcross(deltaTime: number, { direction, run }: MoveIntent, grounded: boolean) {
    const wanted = direction.clone().multiplyScalar(run ? RUN_SPEED : WALK_SPEED);
    const change = new THREE.Vector3(wanted.x - this.velocity.x, 0, wanted.z - this.velocity.z);
    change.clampLength(0, (grounded ? GROUND_ACCELERATION : AIR_ACCELERATION) * deltaTime);
    this.velocity.add(change);
    if (direction.lengthSq() > 0) this.yaw = Math.atan2(direction.x, direction.z);
  }

  /** The vertical speed that keeps the horizontal velocity along this ground (0 if it is too steep to walk). */
  private climbSpeed({ normal }: GroundContact): number {
    if (normal.y < WALKABLE_SLOPE) return 0;
    return -(normal.x * this.velocity.x + normal.z * this.velocity.z) / normal.y;
  }

  private findGround(): GroundContact | null {
    const origin = this.feet.setY(this.feet.y + PLAYER_RADIUS);
    const hit = this.physics.raycast(origin, DOWN, PLAYER_RADIUS + GROUND_REACH, this.body);
    if (!hit) return null;
    // On a slope the rounded bottom touches beside its middle, which rests higher.
    const restingGap = PLAYER_RADIUS * (1 / Math.max(0.2, hit.normal.y) - 1);
    return { gap: hit.distance - PLAYER_RADIUS - restingGap, normal: hit.normal };
  }
}

/** The middle of a player's capsule, from the player's feet. */
export function centerAbove(feet: THREE.Vector3): THREE.Vector3 {
  return feet.clone().setY(feet.y + PLAYER_HEIGHT / 2);
}
