import * as THREE from 'three';
import type { Weather } from '../market/weather.ts';
import type { Shadows } from '../settings/Settings.ts';
import { Clouds } from './Clouds.ts';
import { FORECOURT, WORLD_SIZE } from './layout.ts';
import { MOODS, mixMoods, type Mood } from './moods.ts';
import { Sun } from './Sun.ts';

/** Seconds from a mood to another. */
const CHANGE_TIME = 2;
/** The fog starts at this share of how far one sees. */
const FOG_START = 0.4;
/** Where the light comes from: before the players when they start, on their right. */
const LIGHT_POSITION = new THREE.Vector3(18, 45, -30);
const SHADOW_SIZES: Readonly<Record<Exclude<Shadows, 'off'>, number>> = { low: 1024, high: 2048 };

const STAR_COUNT = 700;
const SKY_RADIUS = 220;
/** Of the sun and the moon: on the light's side, but low enough to be seen from the start. */
const LAMP_HEIGHT = 72;
const LAMP_DISTANCE = 196;
const LAMP_POSITION = LIGHT_POSITION.clone().setY(0).setLength(LAMP_DISTANCE).setY(LAMP_HEIGHT);
const STAR_SIZE = 1.6;
const MOON_RADIUS = 12;
const MOON_COLOR = 0xf3f0dc;

/** The sky, its fog, its light, its clouds and its sun with the weather, and at night its stars and its moon. */
export class Sky {
  private readonly background = new THREE.Color();
  private readonly fog = new THREE.Fog(0, 1, 2);
  private readonly ambient = new THREE.HemisphereLight();
  private readonly light = new THREE.DirectionalLight();
  private readonly stars = createStars();
  private readonly moon = createMoon();
  private readonly sun = new Sun(LAMP_POSITION);
  private readonly clouds = new Clouds();
  private night = false;
  /** This one until the market's is known. */
  private weather: Weather = 'cloudy';
  /** The mood shown, and the change under way: from a mood, done from 0 to 1. Null before the first one. */
  private mood: Mood | null = null;
  private changedFrom: Mood | null = null;
  private changed = 0;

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
    scene.add(this.ambient, this.light, this.light.target, this.stars, this.moon, this.sun.object, this.clouds.object);
  }

  setNight(night: boolean) {
    if (night === this.night && this.mood) return;
    this.night = night;
    this.change();
  }

  setWeather(weather: Weather) {
    if (weather === this.weather) return;
    this.weather = weather;
    this.change();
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
    this.sun.update(deltaTime);
    this.clouds.update(deltaTime);
    if (!this.changedFrom) return;
    this.changed = Math.min(1, this.changed + deltaTime / CHANGE_TIME);
    const done = this.changed === 1;
    this.show(done ? this.wantedMood : mixMoods(this.changedFrom, this.wantedMood, this.changed));
    if (done) this.changedFrom = null;
  }

  private get wantedMood(): Mood {
    return MOODS[this.weather][this.night ? 'night' : 'day'];
  }

  /** Little by little; the first time, at once. */
  private change() {
    this.changedFrom = this.mood;
    this.changed = 0;
    if (!this.mood) this.show(this.wantedMood);
  }

  private show(mood: Mood) {
    this.mood = mood;
    this.background.copy(mood.sky);
    this.fog.color.copy(mood.sky);
    this.ambient.color.copy(mood.above);
    this.ambient.groundColor.copy(mood.below);
    this.ambient.intensity = mood.ambient;
    this.light.color.copy(mood.light);
    this.light.intensity = mood.lightStrength;
    this.clouds.show(mood.clouds, mood.cloud);
    this.sun.show(mood.sun);
    for (const object of [this.stars, this.moon]) {
      object.material.opacity = mood.stars;
      object.visible = mood.stars > 0;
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
  moon.position.copy(LAMP_POSITION);
  return moon;
}
