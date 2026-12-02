import * as THREE from 'three';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';

const USUAL_FOV = 60;
/** Added on screens higher than wide: they would see too little to their left and right. */
const TALL_EXTRA_FOV = 18;
const LOOK_SPEED = 0.0025;
const ZOOM_SPEED = 0.005;
const MIN_DISTANCE = 2.5;
const MAX_DISTANCE = 12;
/** Straight up, or nearly: the whole sky can be seen. */
const MIN_PITCH = -1.55;
const MAX_PITCH = 1.3;
/** The camera goes no lower than this, which would be in the ground or the player: it looks up from there. */
const MIN_ORBIT_PITCH = -0.3;
/** Kept between the camera and the wall it is stopped by. */
const WALL_MARGIN = 0.25;
/** How fast to move back out once nothing is in the way (per second). Moving in is immediate. */
const RECOVER_RATE = 6;
/** The point looked at, above the player's feet: over their head and name, which would hide what they aim at. */
const TARGET_HEIGHT = 2.7;

/** The third-person view: turns around the player with the mouse, and stays on this side of walls. */
export class OrbitCamera {
  readonly camera = new THREE.PerspectiveCamera(USUAL_FOV, 1, 0.1, 300);
  yaw = 0;
  /** Times the usual one. */
  lookSpeed = 1;

  private fieldOfView = USUAL_FOV;
  private aspect = 1;

  /** Nearly level, to see the gate from the start. */
  private pitch = 0.03;
  private wantedDistance = 6;
  private distance = this.wantedDistance;

  look(movementX: number, movementY: number) {
    const speed = LOOK_SPEED * this.lookSpeed;
    this.yaw -= movementX * speed;
    this.pitch = THREE.MathUtils.clamp(this.pitch + movementY * speed, MIN_PITCH, MAX_PITCH);
  }

  zoom(delta: number) {
    this.wantedDistance = THREE.MathUtils.clamp(
      this.wantedDistance + delta * ZOOM_SPEED,
      MIN_DISTANCE,
      MAX_DISTANCE
    );
  }

  update(deltaTime: number, feet: THREE.Vector3, physics: PhysicsSystem) {
    const target = feet.clone().setY(feet.y + TARGET_HEIGHT);
    const orbitPitch = Math.max(MIN_ORBIT_PITCH, this.pitch);
    const backward = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(-orbitPitch, this.yaw, 0, 'YXZ'));
    const wall = physics.raycastWorld(target, backward, this.wantedDistance + WALL_MARGIN);
    const free = wall ? Math.max(0.5, wall.distance - WALL_MARGIN) : this.wantedDistance;
    this.distance =
      free < this.distance
        ? free
        : THREE.MathUtils.lerp(this.distance, free, 1 - Math.exp(-RECOVER_RATE * deltaTime));
    this.camera.position.copy(target).addScaledVector(backward, this.distance);
    this.camera.rotation.set(-this.pitch, this.yaw, 0, 'YXZ');
  }

  resize(aspect: number) {
    this.aspect = aspect;
    this.applyLens();
  }

  /** In degrees, on a screen wider than high. */
  setFieldOfView(degrees: number) {
    this.fieldOfView = degrees;
    this.applyLens();
  }

  private applyLens() {
    this.camera.fov = this.fieldOfView + (this.aspect < 1 ? TALL_EXTRA_FOV : 0);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }
}
