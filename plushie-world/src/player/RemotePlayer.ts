import * as THREE from 'three';
import type { Pose } from '../network/pose.ts';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import { PLAYER_HEIGHT, PLAYER_RADIUS, centerAbove } from './PlayerController.ts';
import { Plushie, type PlushieModel } from './Plushie.ts';

/** How fast to follow the poses received (per second; higher is closer, lower is smoother). */
const FOLLOW_RATE = 12;
/** Farther than this is a jump across the map (a respawn): no gliding there. */
const TELEPORT_DISTANCE = 8;

/** Another player's plushie: solid, and moved smoothly between the poses received. */
export class RemotePlayer {
  private readonly plushie: Plushie;
  private readonly physics: PhysicsSystem;
  private readonly target = new THREE.Vector3();
  /** Null until the first pose: nobody knows where they are. */
  private body: RigidBody | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem, model: PlushieModel) {
    this.physics = physics;
    this.plushie = new Plushie(model);
    this.plushie.object.visible = false;
    scene.add(this.plushie.object);
  }

  applyPose(pose: Pose) {
    const { object } = this.plushie;
    this.target.set(pose.x, pose.y, pose.z);
    const center = centerAbove(this.target);
    const arrives = !this.body || object.position.distanceTo(this.target) > TELEPORT_DISTANCE;
    this.body ??= this.physics.addGuidedCapsule(PLAYER_HEIGHT, PLAYER_RADIUS, center);
    if (arrives) {
      object.position.copy(this.target);
      this.body.setTranslation(center, true);
    }
    object.visible = true;
    this.plushie.face(pose.yaw, arrives);
    this.plushie.setGait(pose.gait);
  }

  update(deltaTime: number) {
    const { position } = this.plushie.object;
    position.lerp(this.target, 1 - Math.exp(-FOLLOW_RATE * deltaTime));
    this.body?.setNextKinematicTranslation(centerAbove(position));
    this.plushie.update(deltaTime);
  }

  dispose() {
    this.plushie.dispose();
    if (this.body) this.physics.removeBody(this.body);
  }
}
