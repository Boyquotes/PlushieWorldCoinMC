// What stands in the world, as plain data: World draws it and makes it solid.
import type { Vector3Tuple } from 'three';

/** The ground is a square this wide, its middle at the origin. */
export const WORLD_SIZE = 80;
export const SPAWN: Vector3Tuple = [0, 0, 12];

export interface Block {
  /** The middle of the block. */
  position: Vector3Tuple;
  size: Vector3Tuple;
  color: number;
  /** Tilt around X, in radians (ramps). */
  tilt?: number;
}

const SAND = 0xe9dcc0;
const BLUE = 0x2f7fb8;
const CORAL = 0xf0876a;
const YELLOW = 0xf4c95d;

export const BLOCKS: readonly Block[] = [
  // Steps to jump up.
  { position: [-10, 0.5, -4], size: [4, 1, 4], color: CORAL },
  { position: [-14, 1, -8], size: [4, 2, 4], color: YELLOW },
  { position: [-10, 1.5, -12], size: [4, 3, 4], color: BLUE },
  // A ramp up to a platform.
  { position: [12, 1.3, -4], size: [4, 0.4, 10], color: SAND, tilt: Math.asin(0.3) },
  { position: [12, 1.48, -12], size: [8, 2.96, 6.5], color: BLUE },
  // Lone blocks.
  { position: [0, 1, -18], size: [6, 2, 2], color: YELLOW },
  { position: [-20, 0.75, 12], size: [3, 1.5, 3], color: BLUE },
  { position: [20, 0.75, 14], size: [3, 1.5, 3], color: CORAL },
];

/** A box with a coin's price on its sides, and its links on one; plushie-api must know the coin (its coins.ts). */
export interface PriceBoxBlock extends Block {
  symbol: string;
  /** The side with the coin's links instead of its price: 1 for the right (+X), -1 for the left. */
  linksFacing: 1 | -1;
}

export const PRICE_BOXES: readonly PriceBoxBlock[] = [
  { symbol: 'BTC', linksFacing: 1, position: [-5, 1.5, 3], size: [3, 3, 3], color: YELLOW },
  { symbol: 'ETH', linksFacing: -1, position: [5, 1.5, 3], size: [3, 3, 3], color: BLUE },
  { symbol: 'SOL', linksFacing: 1, position: [0, 1.5, -6], size: [3, 3, 3], color: CORAL },
];

/** Each tree's place (x, z) and size. */
export const TREES: readonly { x: number; z: number; scale: number }[] = [
  { x: -24, z: -22, scale: 1.3 },
  { x: -30, z: -6, scale: 1 },
  { x: -27, z: 24, scale: 1.2 },
  { x: -8, z: 28, scale: 0.9 },
  { x: 10, z: 30, scale: 1.1 },
  { x: 29, z: 25, scale: 1.3 },
  { x: 32, z: 2, scale: 1 },
  { x: 26, z: -24, scale: 1.2 },
  { x: 5, z: -31, scale: 1 },
  { x: -12, z: -30, scale: 1.1 },
];
