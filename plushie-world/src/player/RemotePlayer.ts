import * as THREE from 'three';
import type { Sounds } from '../audio/Sounds.ts';
import type { Pose } from '../network/pose.ts';
import type { PhysicsSystem, RigidBody } from '../physics/PhysicsSystem.ts';
import { followNight } from '../ui/night.ts';
import { Flashlight } from './Flashlight.ts';
import { NameTag } from './NameTag.ts';
import { PLAYER_HEIGHT, PLAYER_RADIUS, centerAbove } from './PlayerController.ts';
import { Plushie, type PlushieModel } from './Plushie.ts';

/** How fast to follow the poses received (per second; higher is closer, lower is smoother). */
const FOLLOW_RATE = 12;
/** Farther than this is a jump across the map (a respawn): no gliding there. */
const TELEPORT_DISTANCE = 8;

/** Another player's plushie: solid, and moved smoothly between the poses received. */
export class RemotePlayer {
  readonly name: string;
  private readonly plushie: Plushie;
  private readonly tag: NameTag;
  private readonly flashlight: Flashlight;
  private readonly headlampPos = new THREE.Vector3();
  private readonly unfollowNight: () => void;
  private readonly physics: PhysicsSystem;
  private readonly target = new THREE.Vector3();
  /** Null until the first pose: nobody knows where they are. */
  private body: RigidBody | null = null;
  private night = false;
  private flashlightWanted = true;

  constructor(name: string, scene: THREE.Scene, physics: PhysicsSystem, model: PlushieModel, sounds: Sounds) {
    this.name = name;
    this.physics = physics;
    this.plushie = new Plushie(model, sounds);
    this.tag = new NameTag(name);
    this.flashlight = new Flashlight(scene);
    this.plushie.object.add(this.tag.sprite);
    this.plushie.object.visible = false;
    scene.add(this.plushie.object);
    this.unfollowNight = followNight((night) => {
      this.night = night;
      this.updateFlashlight();
    });
  }

  setCoins(coins: number) {
    this.tag.setCoins(coins);
  }

  /** `listener`: where this player's sounds are heard from. */
  applyPose(pose: Pose, listener: THREE.Vector3) {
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
    this.plushie.setJumps(pose.jumps, listener);
    this.flashlightWanted = pose.flashlight ?? true;
    this.flashlight.follow(object, this.plushie.headlampOrigin(this.headlampPos));
    this.updateFlashlight();
  }

  update(deltaTime: number, listener: THREE.Vector3) {
    const { position } = this.plushie.object;
    position.lerp(this.target, 1 - Math.exp(-FOLLOW_RATE * deltaTime));
    this.body?.setNextKinematicTranslation(centerAbove(position));
    this.plushie.update(deltaTime, listener);
    this.flashlight.follow(this.plushie.object, this.plushie.headlampOrigin(this.headlampPos));
  }

  dispose() {
    this.unfollowNight();
    this.flashlight.dispose();
    this.tag.dispose();
    this.plushie.dispose();
    if (this.body) this.physics.removeBody(this.body);
  }

  private updateFlashlight() {
    const lit = this.plushie.object.visible && this.night && this.flashlightWanted;
    this.plushie.setHeadlamp(this.night, lit);
    this.flashlight.setLit(lit);
  }
}
