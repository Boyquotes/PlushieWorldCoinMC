import * as THREE from 'three';
import type { Weather } from '../market/weather.ts';

/** How the sky and its light are. */
export interface Mood {
  sky: THREE.Color;
  /** The light from above, and from the grass below. */
  above: THREE.Color;
  below: THREE.Color;
  ambient: number;
  /** The sun's, or the moon's. */
  light: THREE.Color;
  lightStrength: number;
  cloud: THREE.Color;
  /** From 0 (none) to 1 (all of it), as the next ones. */
  clouds: number;
  sun: number;
  stars: number;
}

const DAY: Mood = {
  sky: new THREE.Color(0xaedcf5),
  above: new THREE.Color(0xffffff),
  below: new THREE.Color(0x8fc46b),
  ambient: 1.6,
  light: new THREE.Color(0xfff3dc),
  lightStrength: 2,
  cloud: new THREE.Color(0xffffff),
  clouds: 0.45,
  sun: 0,
  stars: 0,
};
const NIGHT: Mood = {
  sky: new THREE.Color(0x0b1633),
  above: new THREE.Color(0x8fa8e0),
  below: new THREE.Color(0x1d3327),
  ambient: 0.75,
  light: new THREE.Color(0xbcd0ff),
  lightStrength: 0.7,
  cloud: new THREE.Color(0x2c3a5e),
  clouds: 0.45,
  sun: 0,
  stars: 1,
};

export const MOODS: Readonly<Record<Weather, { day: Mood; night: Mood }>> = {
  gray: {
    day: {
      ...DAY,
      sky: new THREE.Color(0x9aa3ac),
      above: new THREE.Color(0xdfe5ec),
      ambient: 1.5,
      light: new THREE.Color(0xe4e8ee),
      lightStrength: 0.8,
      cloud: new THREE.Color(0x7d868f),
      clouds: 1,
    },
    night: {
      ...NIGHT,
      sky: new THREE.Color(0x171c26),
      lightStrength: 0.35,
      cloud: new THREE.Color(0x2a303b),
      clouds: 1,
      stars: 0,
    },
  },
  cloudy: { day: DAY, night: NIGHT },
  sunny: {
    day: { ...DAY, sky: new THREE.Color(0x6cc3f7), light: new THREE.Color(0xffe9b8), lightStrength: 2.7, clouds: 0, sun: 1 },
    night: { ...NIGHT, clouds: 0 },
  },
};

/** From one (0) to the other (1). */
export function mixMoods(from: Mood, to: Mood, share: number): Mood {
  const color = (key: 'sky' | 'above' | 'below' | 'light' | 'cloud') => from[key].clone().lerp(to[key], share);
  const number = (key: 'ambient' | 'lightStrength' | 'clouds' | 'sun' | 'stars') =>
    THREE.MathUtils.lerp(from[key], to[key], share);
  return {
    sky: color('sky'),
    above: color('above'),
    below: color('below'),
    ambient: number('ambient'),
    light: color('light'),
    lightStrength: number('lightStrength'),
    cloud: color('cloud'),
    clouds: number('clouds'),
    sun: number('sun'),
    stars: number('stars'),
  };
}
