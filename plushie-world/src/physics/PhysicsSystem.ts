import * as RAPIER from '@dimforge/rapier3d-compat';
import type { QuaternionLike, Vector3Like } from 'three';

export type RigidBody = RAPIER.RigidBody;

export interface RaycastHit {
  distance: number;
  normal: Vector3Like;
}

/** The physics world: fixed boxes, and the players' capsules. */
export class PhysicsSystem {
  private readonly world: RAPIER.World;

  private constructor() {
    // The player applies its own gravity (it follows its jump), and nothing else falls.
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  }

  static async create(): Promise<PhysicsSystem> {
    await RAPIER.init();
    return new PhysicsSystem();
  }

  addFixedBox(
    center: Vector3Like,
    size: Vector3Like,
    rotation: QuaternionLike = { x: 0, y: 0, z: 0, w: 1 }
  ): RigidBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z).setRotation(rotation)
    );
    // No friction anywhere, or the player would stick to walls.
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setFriction(0), body);
    return body;
  }

  /** An upright capsule moved by its velocity, and stopped by what it meets. Its `height` includes its rounded ends. */
  addCapsule(height: number, radius: number, center: Vector3Like): RigidBody {
    return this.createCapsule(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).lockRotations(), height, radius, center);
  }

  /** A capsule that goes exactly where it is told (`setNextKinematicTranslation`): others are stopped by it, not it by them. */
  addGuidedCapsule(height: number, radius: number, center: Vector3Like): RigidBody {
    return this.createCapsule(RAPIER.RigidBodyDesc.kinematicPositionBased(), height, radius, center);
  }

  removeBody(body: RigidBody) {
    this.world.removeRigidBody(body);
  }

  private createCapsule(desc: RAPIER.RigidBodyDesc, height: number, radius: number, center: Vector3Like): RigidBody {
    const body = this.world.createRigidBody(desc.setTranslation(center.x, center.y, center.z));
    this.world.createCollider(
      RAPIER.ColliderDesc.capsule(height / 2 - radius, radius).setFriction(0).setRestitution(0),
      body
    );
    return body;
  }

  step(deltaTime: number) {
    this.world.timestep = deltaTime;
    this.world.step();
  }

  /** The first thing along a ray (`direction` of length 1), other than `exclude`. */
  raycast(origin: Vector3Like, direction: Vector3Like, maxDistance: number, exclude?: RigidBody): RaycastHit | null {
    return this.castRay(origin, direction, maxDistance, undefined, exclude);
  }

  /** The first part of the world along a ray: players are passed through. */
  raycastWorld(origin: Vector3Like, direction: Vector3Like, maxDistance: number): RaycastHit | null {
    return this.castRay(origin, direction, maxDistance, RAPIER.QueryFilterFlags.ONLY_FIXED);
  }

  private castRay(
    origin: Vector3Like,
    direction: Vector3Like,
    maxDistance: number,
    flags?: RAPIER.QueryFilterFlags,
    exclude?: RigidBody
  ): RaycastHit | null {
    const ray = new RAPIER.Ray(origin, direction);
    const hit = this.world.castRayAndGetNormal(ray, maxDistance, true, flags, undefined, undefined, exclude);
    return hit && { distance: hit.timeOfImpact, normal: hit.normal };
  }
}
