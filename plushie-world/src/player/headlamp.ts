import * as THREE from 'three';

/** On a plushie of its usual height (1.8 m), standing, facing +Z (crown top is at y = 1.524). */
const BAND_Y = 1.44;
const BAND_RX = 0.39;
const BAND_RZ = 0.335;
const BAND_RADIUS = 0.026;
/** Top strap arches over the crown (y = 1.524) cleanly between the two horns. */
const CROWN_ARCH_HEIGHT = 0.112;
const STRAP_SEGMENTS = 36;

/** Front lamp unit on the forehead, centered above the eyes, tilted slightly downward with the beam. */
const LAMP_Y = 1.465;
const LAMP_Z = 0.35;
const LAMP_TILT = 0.11;
const LENS_OFFSET_Z = 0.072;

/** Small battery pack clipped on the back of the headband (visible in third-person). */
const PACK_Y = 1.445;
const PACK_Z = -0.345;

const HEADLAMP_NAME = 'plushie-headlamp';
const LENS_NAME = 'plushie-headlamp-lens';
const EMITTER_NAME = 'plushie-headlamp-emitter';

const STRAP_COLOR = 0x1f2d3d;
const HOUSING_COLOR = 0x2f7fb8;
const BEZEL_COLOR = 0xf5b301;
const LENS_ON_COLOR = 0xfff6dc;
const LENS_OFF_COLOR = 0x2a3e52;

/** Puts a headlamp (headband, over-crown strap, battery pack, lamp housing, and lens) on the plushie's head bone. */
export function addHeadlamp(model: THREE.Object3D, bone: THREE.Object3D) {
  const strapMaterial = new THREE.MeshLambertMaterial({ color: STRAP_COLOR });
  const housingMaterial = new THREE.MeshLambertMaterial({ color: HOUSING_COLOR });
  const bezelMaterial = new THREE.MeshLambertMaterial({ color: BEZEL_COLOR });
  const lensMaterial = new THREE.MeshBasicMaterial({ color: LENS_ON_COLOR });

  const headlamp = new THREE.Group();
  headlamp.name = HEADLAMP_NAME;
  headlamp.visible = false;

  // Horizontal elastic headband wrapping the forehead and back of the head between the horn bases.
  const bandPoints: THREE.Vector3[] = [];
  for (let i = 0; i < STRAP_SEGMENTS; i++) {
    const angle = (i / STRAP_SEGMENTS) * Math.PI * 2;
    bandPoints.push(new THREE.Vector3(Math.sin(angle) * BAND_RX, BAND_Y, Math.cos(angle) * BAND_RZ));
  }
  const bandCurve = new THREE.CatmullRomCurve3(bandPoints, true);
  const band = new THREE.Mesh(new THREE.TubeGeometry(bandCurve, STRAP_SEGMENTS, BAND_RADIUS, 8, true), strapMaterial);
  headlamp.add(band);

  // Top center strap arching over the crown from front forehead to back of the head.
  const crownPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const angle = (i / 16) * Math.PI;
    crownPoints.push(
      new THREE.Vector3(0, BAND_Y + Math.sin(angle) * CROWN_ARCH_HEIGHT, Math.cos(angle) * BAND_RZ)
    );
  }
  const crownCurve = new THREE.CatmullRomCurve3(crownPoints, false);
  const crownStrap = new THREE.Mesh(new THREE.TubeGeometry(crownCurve, 20, BAND_RADIUS * 0.85, 8, false), strapMaterial);
  headlamp.add(crownStrap);

  // Rear battery pack clipped onto the back of the headband.
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.05), strapMaterial);
  pack.position.set(0, PACK_Y, PACK_Z);
  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.012), housingMaterial);
  packStripe.position.set(0, 0, -0.024);
  pack.add(packStripe);
  headlamp.add(pack);

  // Front lamp assembly on the forehead.
  const lamp = new THREE.Group();
  lamp.position.set(0, LAMP_Y, LAMP_Z);
  lamp.rotation.x = LAMP_TILT;

  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.045), strapMaterial);
  mount.position.set(0, 0, -0.01);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.085, 16), housingMaterial);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0, 0.025);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 20), bezelMaterial);
  bezel.position.set(0, 0, 0.066);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 16), lensMaterial);
  lens.name = LENS_NAME;
  lens.position.set(0, 0, 0.068);

  const emitter = new THREE.Object3D();
  emitter.name = EMITTER_NAME;
  emitter.position.set(0, 0, LENS_OFFSET_Z);

  lamp.add(mount, barrel, bezel, lens, emitter);
  headlamp.add(lamp);

  // Headlamp meshes must not cast shadows that would block the light beam originating from the lens.
  headlamp.traverse((object) => {
    object.castShadow = false;
  });

  model.updateMatrixWorld(true);
  headlamp.applyMatrix4(model.matrixWorld.clone().invert());
  model.add(headlamp);
  bone.attach(headlamp);
}

/** Controls one plushie's headlamp visibility, lens glow state, and live lens world position. */
export class Headlamp {
  private readonly group: THREE.Object3D | null;
  private readonly emitter: THREE.Object3D | null;
  private readonly lensMaterial: THREE.MeshBasicMaterial | null;

  constructor(body: THREE.Object3D) {
    this.group = body.getObjectByName(HEADLAMP_NAME) ?? null;
    this.emitter = body.getObjectByName(EMITTER_NAME) ?? null;
    const lens = body.getObjectByName(LENS_NAME);
    if (lens instanceof THREE.Mesh && lens.material instanceof THREE.MeshBasicMaterial) {
      // Give each plushie its own lens material so turning off one player's headlamp does not dim others.
      this.lensMaterial = lens.material.clone();
      lens.material = this.lensMaterial;
    } else {
      this.lensMaterial = null;
    }
  }

  /** Shows the headlamp on the plushie's head at night, and lights or dims its lens. */
  setState(shown: boolean, lit: boolean) {
    if (this.group) this.group.visible = shown;
    if (this.lensMaterial) this.lensMaterial.color.set(lit ? LENS_ON_COLOR : LENS_OFF_COLOR);
  }

  /** Writes the live animated world position of the headlamp lens into `target`. */
  emitterPosition(target: THREE.Vector3): THREE.Vector3 | null {
    if (!this.emitter) return null;
    return this.emitter.getWorldPosition(target);
  }

  dispose() {
    this.lensMaterial?.dispose();
  }
}
