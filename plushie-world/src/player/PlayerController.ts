import * as THREE from 'three';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import type { Gait } from './gait.ts';

export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.6;

const WALK_SPEED = 6;
const RUN_SPEED = 13;
const GROUND_ACCELERATION = 80;
const AIR_ACCELERATION = 24;
/** Flying goes this many times faster than on the ground, up to this height. */
const FLY_FACTOR = 2;
export const FLY_CEILING = 50;
/** The fastest climb near the ceiling, for each meter left below it (per second). */
const CEILING_SLOWING = 3;

const JUMP_HEIGHT = 2.4;
/** Seconds to the top of a jump: sets the base gravity; apex hang and snappier fall make the arc feel natural. */
const JUMP_TIME = 0.465;
const GRAVITY = (2 * JUMP_HEIGHT) / (JUMP_TIME * JUMP_TIME);
/** Vertical speed band around the peak where gravity eases slightly for a natural apex hang. */
const APEX_SPEED = 2.2;
const APEX_GRAVITY_FACTOR = 0.8;
const FALL_GRAVITY_FACTOR = 1.24;
/** Calibrated so a jump with the apex hang still peaks right at `JUMP_HEIGHT`. */
const JUMP_SPEED = Math.sqrt(
  2 * GRAVITY * JUMP_HEIGHT - (1 / APEX_GRAVITY_FACTOR - 1) * APEX_SPEED * APEX_SPEED
);
/** Share of horizontal velocity immediately redirected when kicking off a double jump in a new direction. */
const DOUBLE_JUMP_REDIRECT = 0.65;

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
  /** While flying: 1 for up, -1 for down. */
  climb: number;
}

interface GroundContact {
  /** Distance below the capsule, beyond where it rests on ground of this slope. */
  gap: number;
  normal: THREE.Vector3Like;
}

/** A capsule that walks, runs, climbs slopes, and jumps, twice if asked. */
export class PlayerController {
  /** The direction last walked in (0 faces +Z); at first, toward the world. */
  yaw = Math.PI;
  /** How many times they jumped. */
  jumps = 0;
  /** Whether the most recent jump was a mid-air double jump. */
  lastJumpWasDouble = false;
  /** Free of the ground and of gravity, but still stopped by what is solid. */
  flying = false;

  private readonly physics: PhysicsSystem;
  private readonly body: RigidBody;
  private readonly velocity = new THREE.Vector3();
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private takingOff = false;
  /** In a jump from the ground: another one may follow before landing. */
  private canDoubleJump = false;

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
    if (this.flying) this.fly(deltaTime, intent);
    else this.moveOnGround(deltaTime, intent);
    this.body.setLinvel(this.velocity, true);
  }

  private fly(deltaTime: number, intent: MoveIntent) {
    const { direction, run, climb } = intent;
    const speed = FLY_FACTOR * (run ? RUN_SPEED : WALK_SPEED);
    // Slower and slower near the ceiling, to stop there.
    const climbSpeed = Math.min(climb * speed, (FLY_CEILING - this.feet.y) * CEILING_SLOWING);
    this.accelerate(direction.clone().multiplyScalar(speed).setY(climbSpeed), GROUND_ACCELERATION * deltaTime);
    this.face(direction);
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.takingOff = false;
    this.canDoubleJump = false;
  }

  /** On the ground, or jumping off it and falling back. */
  private moveOnGround(deltaTime: number, intent: MoveIntent) {
    const ground = this.findGround();
    const climb = ground ? this.climbSpeed(ground) : 0;
    if (this.velocity.y <= Math.max(0, climb) + TAKE_OFF_SPEED) this.takingOff = false;
    const grounded = ground !== null && !this.takingOff;

    this.moveAcross(deltaTime, intent, grounded);

    this.coyoteTimer = grounded ? COYOTE_TIME : Math.max(0, this.coyoteTimer - deltaTime);
    this.jumpBuffer = intent.jump ? JUMP_BUFFER : Math.max(0, this.jumpBuffer - deltaTime);
    if (grounded) this.canDoubleJump = false;
    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.jump();
      this.canDoubleJump = true;
    } else if (intent.jump && this.canDoubleJump) {
      this.doubleJump(intent);
      this.canDoubleJump = false;
    } else if (grounded) {
      // Along the slope, and down onto the ground rather than floating off it.
      const settle = Math.max(0, ground.gap - CONTACT_MARGIN) / deltaTime;
      this.velocity.y = this.climbSpeed(ground) - settle;
    } else {
      this.velocity.y -= this.gravityFor(this.velocity.y) * deltaTime;
    }
  }

  private jump() {
    this.velocity.y = JUMP_SPEED;
    this.takingOff = true;
    this.jumpBuffer = 0;
    this.coyoteTimer = 0;
    this.lastJumpWasDouble = false;
    this.jumps++;
  }

  /** A crisp fresh push-off in mid-air: resets vertical velocity and lets the player redirect cleanly. */
  private doubleJump({ direction, run }: MoveIntent) {
    this.jump();
    this.lastJumpWasDouble = true;
    if (direction.lengthSq() > 0) {
      const speed = run ? RUN_SPEED : WALK_SPEED;
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, direction.x * speed, DOUBLE_JUMP_REDIRECT);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, direction.z * speed, DOUBLE_JUMP_REDIRECT);
      this.face(direction);
    }
  }

  private gravityFor(vy: number): number {
    if (Math.abs(vy) <= APEX_SPEED) return GRAVITY * APEX_GRAVITY_FACTOR;
    return vy < 0 ? GRAVITY * FALL_GRAVITY_FACTOR : GRAVITY;
  }

  /** Brings the horizontal velocity closer to the wanted one. */
  private moveAcross(deltaTime: number, { direction, run }: MoveIntent, grounded: boolean) {
    const wanted = direction.clone().multiplyScalar(run ? RUN_SPEED : WALK_SPEED).setY(this.velocity.y);
    this.accelerate(wanted, (grounded ? GROUND_ACCELERATION : AIR_ACCELERATION) * deltaTime);
    this.face(direction);
  }

  private accelerate(wanted: THREE.Vector3, maxChange: number) {
    this.velocity.add(wanted.sub(this.velocity).clampLength(0, maxChange));
  }

  private face(direction: THREE.Vector3) {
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
