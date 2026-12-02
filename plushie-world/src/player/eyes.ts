import * as THREE from 'three';

/** In a plushie of its usual height, standing, facing +Z. */
const EYE_X = 0.185;
const EYE_Y = 1.31;
const EYE_Z = 0.4;
const EYE_RADIUS = 0.165;
/** Cartoon eyes: a little higher than wide, and flat. */
const EYE_SHAPE = new THREE.Vector3(0.95, 1.15, 0.5);
/** They look up and outward, as the head is round there. */
const TILT_UP = -0.5;
const TILT_OUT = 0.25;
const EYES = 'plushie-eyes';

/** Seconds between two blinks (from, to), and how long one lasts. */
const BLINK_PAUSE: readonly [number, number] = [2, 5];
const BLINK_TIME = 0.16;
const CLOSED = 0.08;

/** Puts two eyes on a model, held by `bone`: its copies have them too. */
export function addEyes(model: THREE.Object3D, bone: THREE.Object3D) {
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const iris = new THREE.MeshLambertMaterial({ color: 0x3fa63f, emissive: 0x3fa63f, emissiveIntensity: 0.2 });
  const pupil = new THREE.MeshBasicMaterial({ color: 0x0b1220 });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ball = new THREE.SphereGeometry(EYE_RADIUS, 20, 14);

  /** A smaller ball, half sunk in the eye. */
  const spot = (material: THREE.Material, size: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(ball, material);
    mesh.scale.set(size, size, size * 0.35);
    mesh.position.set(x, y, z).multiplyScalar(EYE_RADIUS);
    return mesh;
  };

  const eyes = new THREE.Group();
  eyes.name = EYES;
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * EYE_X, EYE_Y, EYE_Z);
    eye.rotation.set(TILT_UP, side * TILT_OUT, 0, 'YXZ');
    eye.scale.copy(EYE_SHAPE);
    eye.add(
      new THREE.Mesh(ball, white),
      // Looking ahead, and a little toward each other.
      spot(iris, 0.62, -side * 0.1, -0.06, 0.82),
      spot(pupil, 0.4, -side * 0.1, -0.06, 0.98),
      spot(shine, 0.17, 0.08, 0.16, 1.1),
      spot(shine, 0.09, -0.16, -0.2, 1.1)
    );
    eyes.add(eye);
  }
  model.updateMatrixWorld(true);
  eyes.applyMatrix4(model.matrixWorld.clone().invert());
  model.add(eyes);
  bone.attach(eyes);
}

/** The blinking of one plushie's eyes. */
export class Blinking {
  private readonly eyes: readonly THREE.Object3D[];
  private untilBlink = THREE.MathUtils.randFloat(...BLINK_PAUSE);

  constructor(body: THREE.Object3D) {
    this.eyes = body.getObjectByName(EYES)?.children ?? [];
  }

  update(deltaTime: number) {
    this.untilBlink -= deltaTime;
    if (this.untilBlink < -BLINK_TIME) this.untilBlink = THREE.MathUtils.randFloat(...BLINK_PAUSE);
    // Closed in the middle of the blink.
    const progress = THREE.MathUtils.clamp(-this.untilBlink / BLINK_TIME, 0, 1);
    const open = 1 - (1 - CLOSED) * Math.sin(Math.PI * progress);
    for (const eye of this.eyes) eye.scale.y = EYE_SHAPE.y * open;
  }
}
