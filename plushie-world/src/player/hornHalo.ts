import * as THREE from 'three';

/** Along each horn: from its root to its middle, from its middle to its tip, and its tip. */
const HORNS = ['L', 'R'].map((side) => [`Horn_${side}`, `Horn_${side}_Mid`, `Horn_${side}_End`] as const);
const HALO = 'plushie-horn-halo';
/** When the hour went down, and when it went up. */
export const HALO_COLORS = { down: 0xff2a1a, up: 0x2aff5a } as const;
/** Meters, for a plushie of its usual height, at the smallest move. */
const SIZE = 0.5;
const TIP_SIZE = 0.38;

/** Each percent the hour moved adds this much: the halo is as bright as it gets at 4 %. */
const BRIGHTNESS = { least: 0.4, perPercent: 0.15 };
/** Each percent makes it this much wider, up to 5 %. */
const GROWTH = { perPercent: 0.2, upToPercent: 5 };
/** Blinks a second: it blinks at any move, and faster as it gets bigger. */
const BLINKS = { least: 0.7, perPercent: 0.8, most: 6 };
/** How bright it is between two blinks, of its brightness. */
const DIMMEST = 0.15;

/**
 * The light of the horns, the same on every plushie: red when TOTAL, TOTAL2, and TOTAL3 fell over the last hour, on
 * average, green when they rose; brighter, wider, and blinking faster for each percent more.
 */
export class HornLight {
  readonly material = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: HALO_COLORS.down,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0,
    visible: false,
  });
  /** How much wider than at the smallest move. */
  growth = 1;
  /** How much the hour moved, up or down, in percent; 0 when it did not, or when it is not known. */
  private move = 0;
  /** Of the blink, in turns. */
  private phase = 0;

  /** How the totals changed over the last hour, in percent; null if it is not known. */
  setHourChange(change: number | null) {
    this.move = change === null ? 0 : Math.abs(change);
    this.material.visible = this.move > 0;
    const up = change !== null && change > 0;
    this.material.color.set(up ? HALO_COLORS.up : HALO_COLORS.down);
    // Red is added to what is behind, to burn brighter; green is not: over the red ground, it would be yellow.
    const blending = up ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (blending !== this.material.blending) {
      this.material.blending = blending;
      this.material.needsUpdate = true;
    }
    this.growth = 1 + GROWTH.perPercent * Math.min(this.move, GROWTH.upToPercent);
  }

  update(deltaTime: number) {
    if (this.move === 0) return;
    const blinks = Math.min(BLINKS.most, BLINKS.least + BLINKS.perPercent * this.move);
    this.phase = (this.phase + blinks * deltaTime) % 1;
    const brightness = Math.min(1, BRIGHTNESS.least + BRIGHTNESS.perPercent * this.move);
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
