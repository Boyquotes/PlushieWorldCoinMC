import * as THREE from 'three';

/** Along each horn: from its root to its middle, from its middle to its tip, and its tip. */
const HORNS = ['L', 'R'].map((side) => [`Horn_${side}`, `Horn_${side}_Mid`, `Horn_${side}_End`] as const);
const HALO = 'plushie-horn-halo';
const COLOR = 0xff2a1a;
/** Meters, for a plushie of its usual height, at the smallest drop. */
const SIZE = 0.5;
const TIP_SIZE = 0.38;

/** Each percent of drop over the hour adds this much: the halo is as bright as it gets at 4 %. */
const BRIGHTNESS = { least: 0.4, perPercent: 0.15 };
/** Each percent makes it this much wider, up to 5 %. */
const GROWTH = { perPercent: 0.2, upToPercent: 5 };
/** Blinks a second: it blinks at any drop, and faster as it gets deeper. */
const BLINKS = { least: 0.7, perPercent: 0.8, most: 6 };
/** How bright it is between two blinks, of its brightness. */
const DIMMEST = 0.15;

/**
 * The red light of the horns, the same on every plushie: it shows when TOTAL, TOTAL2, and TOTAL3 fell over the
 * last hour, on average, brighter, wider, and blinking faster for each percent more.
 */
export class HornLight {
  readonly material = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: COLOR,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0,
    visible: false,
  });
  /** How much wider than at the smallest drop. */
  growth = 1;
  /** In percent; 0 when the hour did not go down. */
  private drop = 0;
  /** Of the blink, in turns. */
  private phase = 0;

  /** How the totals changed over the last hour, in percent; null if it is not known. */
  setHourChange(change: number | null) {
    this.drop = change !== null && change < 0 ? -change : 0;
    this.material.visible = this.drop > 0;
    this.growth = 1 + GROWTH.perPercent * Math.min(this.drop, GROWTH.upToPercent);
  }

  update(deltaTime: number) {
    if (this.drop === 0) return;
    const blinks = Math.min(BLINKS.most, BLINKS.least + BLINKS.perPercent * this.drop);
    this.phase = (this.phase + blinks * deltaTime) % 1;
    const brightness = Math.min(1, BRIGHTNESS.least + BRIGHTNESS.perPercent * this.drop);
    const lit = 0.5 + 0.5 * Math.cos(2 * Math.PI * this.phase);
    this.material.opacity = brightness * (DIMMEST + (1 - DIMMEST) * lit);
  }
}

/** Puts the halos on a model's horns, held by their bones: its copies have them too. */
export function addHornHalos(model: THREE.Object3D, light: HornLight) {
  model.updateMatrixWorld(true);
  const at = (name: string) => {
    const bone = model.getObjectByName(name);
    if (!bone) throw new Error(`The plushie model has no "${name}" bone.`);
    return { bone, position: bone.getWorldPosition(new THREE.Vector3()) };
  };
  const add = (bone: THREE.Object3D, position: THREE.Vector3, size: number) => {
    const halo = new THREE.Sprite(light.material);
    halo.name = HALO;
    halo.position.copy(position);
    halo.scale.setScalar(size);
    halo.renderOrder = 1;
    bone.attach(halo);
    // Held by the bone, the same size is another scale: the one to grow from.
    halo.userData.scale = halo.scale.x;
  };
  for (const names of HORNS) {
    const [root, middle, tip] = names.map(at);
    add(middle.bone, root.position.clone().lerp(middle.position, 0.5), SIZE);
    add(tip.bone, middle.position.clone().lerp(tip.position, 0.5), SIZE);
    add(tip.bone, tip.position, TIP_SIZE);
  }
}

/** The halos of one plushie, as wide as the light says. */
export class HornHalos {
  private readonly halos: THREE.Object3D[] = [];
  private readonly light: HornLight;

  constructor(body: THREE.Object3D, light: HornLight) {
    this.light = light;
    body.traverse((object) => {
      if (object.name === HALO) this.halos.push(object);
    });
  }

  update() {
    if (!this.light.material.visible) return;
    for (const halo of this.halos) halo.scale.setScalar(halo.userData.scale * this.light.growth);
  }
}

/** White in the middle, fading to nothing at the edge: the material's color tints it. */
function glowTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
