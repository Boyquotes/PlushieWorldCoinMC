import * as THREE from 'three';
import type { Shadows } from '../settings/Settings.ts';
import { FORECOURT, WORLD_SIZE } from './layout.ts';

/** How the sky and its light are. */
interface Mood {
  sky: THREE.Color;
  /** From above, and from the grass below. */
  above: THREE.Color;
  below: THREE.Color;
  ambient: number;
  /** The sun's, or the moon's. */
  light: THREE.Color;
  lightStrength: number;
  stars: number;
}

const DAY: Mood = {
  sky: new THREE.Color(0xaedcf5),
  above: new THREE.Color(0xffffff),
  below: new THREE.Color(0x8fc46b),
  ambient: 1.6,
  light: new THREE.Color(0xfff3dc),
  lightStrength: 2,
  stars: 0,
};
const NIGHT: Mood = {
  sky: new THREE.Color(0x0b1633),
  above: new THREE.Color(0x8fa8e0),
  below: new THREE.Color(0x1d3327),
  ambient: 0.75,
  light: new THREE.Color(0xbcd0ff),
  lightStrength: 0.7,
  stars: 1,
};

/** Seconds from one to the other. */
const CHANGE_TIME = 2;
/** The fog starts at this share of how far one sees. */
const FOG_START = 0.4;
/** Where the light comes from; the moon is in that direction. */
const LIGHT_POSITION = new THREE.Vector3(25, 45, 20);
const SHADOW_SIZES: Readonly<Record<Exclude<Shadows, 'off'>, number>> = { low: 1024, high: 2048 };

const STAR_COUNT = 700;
const SKY_RADIUS = 220;
const STAR_SIZE = 1.6;
const MOON_RADIUS = 12;
const MOON_COLOR = 0xf3f0dc;

/** The sky, its fog, its light, and at night its stars and its moon. */
export class Sky {
  private readonly background = new THREE.Color();
  private readonly fog = new THREE.Fog(0, 1, 2);
  private readonly ambient = new THREE.HemisphereLight();
  private readonly light = new THREE.DirectionalLight();
  private readonly stars = createStars();
  private readonly moon = createMoon();
  /** From 0 (day) to 1 (night), and where it is going. */
  private darkness: number | null = null;
  private wantedDarkness = 0;

  constructor(scene: THREE.Scene) {
    scene.background = this.background;
    scene.fog = this.fog;
    // The middle of all there is, forecourt included.
    this.light.target.position.z = FORECOURT.depth / 2;
    this.light.position.copy(LIGHT_POSITION).add(this.light.target.position);
    this.light.shadow.normalBias = 0.05;
    const reach = (WORLD_SIZE + FORECOURT.depth) * 0.55;
    const bounds = { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 150 };
    Object.assign(this.light.shadow.camera, bounds);
    scene.add(this.ambient, this.light, this.light.target, this.stars, this.moon);
  }

  /** The first time, at once. */
  setNight(night: boolean) {
    this.wantedDarkness = night ? 1 : 0;
    if (this.darkness === null) this.show(this.wantedDarkness);
  }

  setViewDistance(meters: number) {
    this.fog.near = meters * FOG_START;
    this.fog.far = meters;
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

  update(deltaTime: number) {
    if (this.darkness === null || this.darkness === this.wantedDarkness) return;
    const step = deltaTime / CHANGE_TIME;
    const left = this.wantedDarkness - this.darkness;
    this.show(this.darkness + THREE.MathUtils.clamp(left, -step, step));
  }

  private show(darkness: number) {
    this.darkness = darkness;
    const mix = (day: number, night: number) => THREE.MathUtils.lerp(day, night, darkness);
    this.background.lerpColors(DAY.sky, NIGHT.sky, darkness);
    this.fog.color.copy(this.background);
    this.ambient.color.lerpColors(DAY.above, NIGHT.above, darkness);
    this.ambient.groundColor.lerpColors(DAY.below, NIGHT.below, darkness);
    this.ambient.intensity = mix(DAY.ambient, NIGHT.ambient);
    this.light.color.lerpColors(DAY.light, NIGHT.light, darkness);
    this.light.intensity = mix(DAY.lightStrength, NIGHT.lightStrength);
    for (const { material, object } of [
      { material: this.stars.material, object: this.stars },
      { material: this.moon.material, object: this.moon },
    ]) {
      material.opacity = mix(DAY.stars, NIGHT.stars);
      object.visible = material.opacity > 0;
    }
  }
}

/** Above the horizon only. */
function createStars() {
  const positions: number[] = [];
  const direction = new THREE.Vector3();
  for (let i = 0; i < STAR_COUNT; i++) {
    direction.randomDirection();
    direction.y = Math.abs(direction.y);
    positions.push(...direction.multiplyScalar(SKY_RADIUS));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: STAR_SIZE,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Points(geometry, material);
}

/** Low poly, as the rest. */
function createMoon() {
  const material = new THREE.MeshBasicMaterial({ color: MOON_COLOR, transparent: true, fog: false });
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(MOON_RADIUS, 2), material);
  moon.position.copy(LIGHT_POSITION).setLength(SKY_RADIUS * 0.95);
  return moon;
}
