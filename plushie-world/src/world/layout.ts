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

/** A box with a coin's price on its sides, its links on one, its rank on a pole beside it, and its logo over it; plushie-api must know the coin (its coins.ts). */
export interface PriceBoxBlock extends Block {
  symbol: string;
  name: string;
  /** The side with the coin's links instead of its price: 1 for the right (+X), -1 for the left. */
  linksFacing: 1 | -1;
}

export const PRICE_BOXES: readonly PriceBoxBlock[] = [
  { symbol: 'BTC', name: 'Bitcoin', linksFacing: 1, position: [-5, 1.5, 3], size: [3, 3, 3], color: YELLOW },
  { symbol: 'ETH', name: 'Ethereum', linksFacing: -1, position: [5, 1.5, 3], size: [3, 3, 3], color: BLUE },
  { symbol: 'SOL', name: 'Solana', linksFacing: 1, position: [-3.5, 1.5, -6], size: [3, 3, 3], color: CORAL },
  { symbol: 'BNB', name: 'BNB', linksFacing: -1, position: [3.5, 1.5, -6], size: [3, 3, 3], color: SAND },
  { symbol: 'XRP', name: 'XRP', linksFacing: 1, position: [-13, 1.5, 5], size: [3, 3, 3], color: BLUE },
  { symbol: 'DOGE', name: 'Dogecoin', linksFacing: -1, position: [13, 1.5, 6.5], size: [3, 3, 3], color: YELLOW },
  { symbol: 'ADA', name: 'Cardano', linksFacing: -1, position: [22, 1.5, 4], size: [3, 3, 3], color: CORAL },
  { symbol: 'TRX', name: 'TRON', linksFacing: 1, position: [-23.5, 1.5, 6], size: [3, 3, 3], color: SAND },
];

/** A rank pole is this wide (its sign), this high (its sign is over the box), and this far from its box. */
const RANK_POLE_WIDTH = 1.1;
const RANK_POLE_HEIGHT = 4.8;
const RANK_POLE_GAP = 0.5;

/** The rank's pole, beside its box: across from the links, at the front so that the box does not hide it. */
export function rankPoleOf({ position: [x, , z], size, linksFacing, color }: PriceBoxBlock): Block {
  const offset = size[0] / 2 + RANK_POLE_GAP + RANK_POLE_WIDTH / 2;
  return {
    position: [x - linksFacing * offset, RANK_POLE_HEIGHT / 2, z + (size[2] - RANK_POLE_WIDTH) / 2],
    size: [RANK_POLE_WIDTH, RANK_POLE_HEIGHT, RANK_POLE_WIDTH],
    color,
  };
}

export const RANK_POLES: readonly Block[] = PRICE_BOXES.map(rankPoleOf);

/** The desk where a box is asked for, in the middle of the world. */
export const KIOSK: Block = { position: [0, 1.15, 0], size: [1.8, 2.3, 0.8], color: CORAL };

/** The ground under each coin to take (COIN_COUNT of them). */
export const COINS: readonly Vector3Tuple[] = [
  // Around the price boxes.
  [0, 0, 2],
  [0, 0, -6],
  [0, 0, -13],
  // Up the steps, up the ramp, and on the platform.
  [-10, 1, -4],
  [-14, 2, -8],
  [-10, 3, -12],
  [12, 1.5, -4],
  [12, 2.96, -12],
  // Across the world.
  [0, 0, -24],
  [-22, 0, -15],
  [-20, 0, 2],
  [-34, 0, 10],
  [-14, 0, 20],
  [0, 0, 34],
  [14, 0, 22],
  [24, 0, -6],
  [22, 0, -17],
  // In the corners.
  [-33, 0, -33],
  [33, 0, -33],
  [33, 0, 33],
  [-33, 0, 33],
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
