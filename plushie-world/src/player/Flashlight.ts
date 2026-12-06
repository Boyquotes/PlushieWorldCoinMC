import * as THREE from 'three';
import type { Shadows } from '../settings/Settings.ts';

/** Warm white light, to stand out against the cool blue night. */
const BEAM_COLOR = 0xfff3d4;
const LIGHT_INTENSITY = 35;
const LIGHT_DISTANCE = 42;
const LIGHT_ANGLE = Math.PI / 5;
const LIGHT_PENUMBRA = 0.55;
const LIGHT_DECAY = 1.4;

/** Fallback head-mounted lamp position (facing +Z) when no rig lens emitter is provided. */
const LAMP_HEIGHT = 1.46;
const LAMP_FORWARD = 0.42;
/** Pointed ahead and slightly down onto the ground from the headlamp. */
const TARGET_DROP = 1.36;
const TARGET_DISTANCE = 14;

/** The faint visible cone of light in the air ahead of the headlamp lens. */
const BEAM_LENGTH = 9;
const BEAM_START_RADIUS = 0.065;
const BEAM_END_RADIUS = 3.2;
const BEAM_OPACITY = 0.11;
const GLOW_SIZE = 0.34;

const SHADOW_SIZES: Readonly<Record<Exclude<Shadows, 'off'>, number>> = { low: 512, high: 1024 };

let sharedBeamTexture: THREE.Texture | null | undefined;
let sharedGlowTexture: THREE.Texture | null | undefined;

/** A flashlight shining ahead of the plushie at night. */
export class Flashlight {
  readonly object = new THREE.Group();
  readonly light: THREE.SpotLight;
  private readonly beam: THREE.Mesh;
  private readonly glow: THREE.Sprite;

  constructor(scene: THREE.Scene) {
    this.light = new THREE.SpotLight(BEAM_COLOR, LIGHT_INTENSITY, LIGHT_DISTANCE, LIGHT_ANGLE, LIGHT_PENUMBRA, LIGHT_DECAY);
    this.light.position.set(0, 0, 0);
    this.light.target.position.set(0, -TARGET_DROP, TARGET_DISTANCE);
    this.light.shadow.camera.near = 0.65;
    this.light.shadow.camera.far = LIGHT_DISTANCE;
    this.light.shadow.normalBias = 0.05;
    this.light.shadow.bias = -0.0005;

    this.beam = createBeam();
    this.glow = createGlow();
    this.object.add(this.light, this.light.target, this.beam, this.glow);
    this.object.visible = false;
    scene.add(this.object);
  }

  get isLit(): boolean {
    return this.object.visible;
  }

  setLit(lit: boolean) {
    this.object.visible = lit;
  }

  /** Hides the visible cone and glow when seeing through the plushie's eyes in VR. */
  setShowBeam(shown: boolean) {
    this.beam.visible = shown;
    this.glow.visible = shown;
  }

  setShadows(shadows: Shadows) {
    this.light.castShadow = shadows !== 'off';
    if (shadows === 'off') return;
    const { shadow } = this.light;
    const size = SHADOW_SIZES[shadows];
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.setScalar(size);
    // It is made again, with its new size.
    shadow.map?.dispose();
    shadow.map = null;
  }

  /** Stays at the headlamp lens (or default forehead offset) and turns the way the plushie faces. */
  follow(plushie: THREE.Object3D, origin?: THREE.Vector3) {
    const yaw = plushie.rotation.y;
    if (origin) {
      this.object.position.copy(origin);
    } else {
      this.object.position.set(
        plushie.position.x + Math.sin(yaw) * LAMP_FORWARD,
        plushie.position.y + LAMP_HEIGHT,
        plushie.position.z + Math.cos(yaw) * LAMP_FORWARD
      );
    }
    this.object.rotation.y = yaw;
  }

  dispose() {
    this.object.removeFromParent();
    this.light.shadow.map?.dispose();
    this.light.dispose();
    this.beam.geometry.dispose();
    (this.beam.material as THREE.Material).dispose();
    this.glow.material.dispose();
  }
}

function createBeam(): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(BEAM_START_RADIUS, BEAM_END_RADIUS, BEAM_LENGTH, 20, 1, true);
  // Narrow end at the origin, widening along +Z.
  geometry.translate(0, -BEAM_LENGTH / 2, 0);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: BEAM_COLOR,
    map: beamTexture(),
    transparent: true,
    opacity: BEAM_OPACITY,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = Math.atan2(TARGET_DROP, TARGET_DISTANCE);
  mesh.renderOrder = 1;
  return mesh;
}

function createGlow(): THREE.Sprite {
  const material = new THREE.SpriteMaterial({
    map: glowTexture(),
    color: BEAM_COLOR,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(GLOW_SIZE);
  sprite.renderOrder = 1;
  return sprite;
}

/** Bright near the lamp, fading out along the cone; null outside a browser (tests). */
function beamTexture(): THREE.Texture | null {
  if (sharedBeamTexture !== undefined) return sharedBeamTexture;
  if (typeof document === 'undefined') return (sharedBeamTexture = null);
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return (sharedBeamTexture = null);
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return (sharedBeamTexture = texture);
}

/** Soft round glow at the bulb; null outside a browser (tests). */
function glowTexture(): THREE.Texture | null {
  if (sharedGlowTexture !== undefined) return sharedGlowTexture;
  if (typeof document === 'undefined') return (sharedGlowTexture = null);
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return (sharedGlowTexture = null);
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return (sharedGlowTexture = texture);
}
