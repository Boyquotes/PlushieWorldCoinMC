// What stands in the world, as plain data: World draws it and makes it solid.
import type { Vector3Tuple } from 'three';

/** The ground is a square this wide, its middle at the origin. */
export const WORLD_SIZE = 120;
/** Before the world, on its +Z side: a lawn where players start, and the gate in the hedge that leads in. */
export const FORECOURT = { width: 32, depth: 34 };
export const GATE_WIDTH = 9;
export const SPAWN: Vector3Tuple = [0, 0, WORLD_SIZE / 2 + 22];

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
  { position: [-26, 0.5, -14], size: [4, 1, 4], color: CORAL },
  { position: [-30, 1, -18], size: [4, 2, 4], color: YELLOW },
  { position: [-26, 1.5, -22], size: [4, 3, 4], color: BLUE },
  // A ramp up to a platform.
  { position: [26, 1.3, -14], size: [4, 0.4, 10], color: SAND, tilt: Math.asin(0.3) },
  { position: [26, 1.48, -22], size: [8, 2.96, 6.5], color: BLUE },
  // Lone blocks.
  // Out of the way to the panels at the far end.
  { position: [-24, 1, -8], size: [2, 2, 6], color: YELLOW },
  { position: [-20, 0.75, 12], size: [3, 1.5, 3], color: BLUE },
  { position: [20, 0.75, 14], size: [3, 1.5, 3], color: CORAL },
];

/** A box with a coin's price on its sides, its links on one, its rank on a pole beside it, and its logo over it; plushie-api must know the coin (its coins.ts). */
export interface PriceBoxBlock extends Block {
  /** CoinMarketCap's. */
  id: number;
  symbol: string;
  name: string;
  /** The side with the coin's links instead of its price: 1 for the right (+X), -1 for the left. */
  linksFacing: 1 | -1;
}

/** The coins with a box, around the circle: from the left of the start to its right. */
const BOX_COINS: readonly Pick<PriceBoxBlock, 'id' | 'symbol' | 'name' | 'color'>[] = [
  { id: 1, symbol: 'BTC', name: 'Bitcoin', color: YELLOW },
  { id: 52, symbol: 'XRP', name: 'XRP', color: BLUE },
  { id: 1958, symbol: 'TRX', name: 'TRON', color: SAND },
  { id: 5426, symbol: 'SOL', name: 'Solana', color: CORAL },
  { id: 1975, symbol: 'LINK', name: 'Chainlink', color: BLUE },
  { id: 32196, symbol: 'HYPE', name: 'Hyperliquid', color: YELLOW },
  { id: 1839, symbol: 'BNB', name: 'BNB', color: SAND },
  { id: 2010, symbol: 'ADA', name: 'Cardano', color: CORAL },
  { id: 74, symbol: 'DOGE', name: 'Dogecoin', color: YELLOW },
  { id: 1027, symbol: 'ETH', name: 'Ethereum', color: BLUE },
];
const BOX_SIZE = 3;
/** From the middle of the world to the middle of each box. */
const BOX_RING_RADIUS = 16;

/** Evenly around, with one place left empty for the way in from the start. */
export const PRICE_BOXES: readonly PriceBoxBlock[] = BOX_COINS.map((coin, index) => {
  const angle = (2 * Math.PI * (index + 1)) / (BOX_COINS.length + 1);
  const x = -BOX_RING_RADIUS * Math.sin(angle);
  const z = BOX_RING_RADIUS * Math.cos(angle);
  return {
    ...coin,
    position: [x, BOX_SIZE / 2, z],
    size: [BOX_SIZE, BOX_SIZE, BOX_SIZE],
    linksFacing: x < 0 ? 1 : -1,
  };
});

/** The box of a coin that is not around the circle, in the middle of it. */
export function circleBlock(coinId: number): PriceBoxBlock {
  return {
    id: coinId,
    symbol: '…',
    name: '',
    color: CORAL,
    position: [0, BOX_SIZE / 2, 0],
    size: [BOX_SIZE, BOX_SIZE, BOX_SIZE],
    linksFacing: 1,
  };
}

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

/** A chart's billboard: wide, above the players' heads, on a pole this far from the box. */
const CHART_SIZE: Vector3Tuple = [5.2, 3.4, 0.25];
const CHART_BOTTOM = 3.4;
const CHART_POLE_WIDTH = 0.35;
const CHART_POLE_GAP = 2.8;
/**
 * Charts that share the way between two boxes: side by side above it, in line with the backs of the boxes, above their
 * logos even seen from the circle, on poles against the boxes' back corners, so that the way stays open.
 */
const SHARED_CHART_BOTTOM = 6.8;
const SHARED_CHART_GAP = 0.1;
const SHARED_POLE_GAP = 0.05;

/**
 * Across the box from the rank's pole: one walks under it to the links. Two boxes across the way from each other at the
 * back would have their charts in the same place, one through the other: those stand side by side, higher.
 */
export function chartBoardOf(block: PriceBoxBlock): Record<'board' | 'pole', Block> {
  const beside = chartBeside(block);
  const other = PRICE_BOXES.find((box) => box.id !== block.id && chartsMeet(beside, chartBeside(box)));
  const { color, size, position: [x, , z] } = block;
  let [boardX, poleX, chartZ, bottom] = [beside[0], beside[0], z, CHART_BOTTOM];
  if (other) {
    const middle = (x + other.position[0]) / 2;
    const side = Math.sign(x - middle);
    boardX = middle + side * (CHART_SIZE[0] / 2 + SHARED_CHART_GAP);
    poleX = x - side * (size[0] / 2 + CHART_POLE_WIDTH / 2 + SHARED_POLE_GAP);
    chartZ = z + Math.sign(z) * (size[2] / 2);
    bottom = SHARED_CHART_BOTTOM;
  }
  return {
    board: { position: [boardX, bottom + CHART_SIZE[1] / 2, chartZ], size: CHART_SIZE, color },
    pole: { position: [poleX, bottom / 2, chartZ], size: [CHART_POLE_WIDTH, bottom, CHART_POLE_WIDTH], color },
  };
}

/** Its place on the side of the links, (x, z). */
function chartBeside({ position: [x, , z], size, linksFacing }: PriceBoxBlock): [number, number] {
  return [x + linksFacing * (size[0] / 2 + CHART_POLE_GAP), z];
}

/** Charts face ±Z: they meet if they are in about the same plane, closer than their width. */
function chartsMeet([x1, z1]: [number, number], [x2, z2]: [number, number]): boolean {
  return Math.abs(z1 - z2) < 1 && Math.abs(x1 - x2) < CHART_SIZE[0];
}



/** Of all the boxes, though not all have a chart: coins are the same for all players. */
export const CHART_POLES: readonly Block[] = PRICE_BOXES.map((block) => chartBoardOf(block).pole);

export const RANK_POLES: readonly Block[] = PRICE_BOXES.map(rankPoleOf);

/** Where a panel stands. */
export interface PanelPlace {
  position: Vector3Tuple;
  size: Vector3Tuple;
  /** Turn around Y, in radians. */
  yaw: number;
}

/** A panel with figures of the market: the ids are those of plushie-api's indicators, several for a row of small figures. */
export interface IndicatorBoardPlace extends PanelPlace {
  rows: readonly (string | string[])[];
}

const MARKET_PANEL_SIZE: Vector3Tuple = [5.2, 4.4, 0.25];
/** The panels stand in two arcs around the place where players come in, facing it; angles from straight ahead. */
const RIGHT_ARC = { side: 1, z: WORLD_SIZE / 2 - 2, radius: 14, first: Math.PI / 6, step: (24 * Math.PI) / 180 };
const LEFT_ARC = { side: -1, z: WORLD_SIZE / 2 - 2, radius: 20, first: Math.PI / 9, step: (16.3 * Math.PI) / 180 };

function arcPlace({ side, z, radius, first, step }: typeof RIGHT_ARC, index: number): PanelPlace {
  const angle = first + index * step;
  const x = side * radius * Math.sin(angle);
  return { position: [x, MARKET_PANEL_SIZE[1] / 2, z - radius * Math.cos(angle)], size: MARKET_PANEL_SIZE, yaw: -side * angle };
}

/** On the left of the way in, the nearest to it first: what was liquidated. */
export const LIQUIDATION_BOARD = arcPlace(LEFT_ARC, 0);
export const CMC20_BOARD = arcPlace(LEFT_ARC, 3);
export const CEX_DEX_BOARD = arcPlace(LEFT_ARC, 4);

export const INDICATOR_BOARDS: readonly IndicatorBoardPlace[] = [
  // On the right, from the left to the right.
  { ...arcPlace(RIGHT_ARC, 0), rows: ['total', 'total2', 'total3'] },
  { ...arcPlace(RIGHT_ARC, 1), rows: ['btc-dominance', 'altcoin-season', 'cmc20'] },
  { ...arcPlace(RIGHT_ARC, 2), rows: ['fear-and-greed', 'open-interest'] },
  // On the left: the whole market.
  { ...arcPlace(LEFT_ARC, 1), rows: ['eth-dominance', 'total-volume', ['cryptos', 'exchanges', 'dex-tokens']] },
  { ...arcPlace(LEFT_ARC, 2), rows: ['stablecoins', 'defi', 'altcoins', 'derivatives'] },
];

/** Beyond the circle, turned to it: the categories, and the main coins of the one pressed. */
export const CATEGORY_BOARD: PanelPlace = { position: [11.5, 2.2, -27], size: [7.2, 4.4, 0.25], yaw: -0.4 };

/** At the far end of the world, in a row along its hedge, each turned to the middle: the lists of the plans above basic and RWA. */
const FAR_PANEL_SIZE: Vector3Tuple = [6.4, 4.8, 0.25];
const FAR_ROW_Z = -55;

function farPlace(x: number): PanelPlace {
  return { position: [x, FAR_PANEL_SIZE[1] / 2, FAR_ROW_Z], size: FAR_PANEL_SIZE, yaw: Math.atan2(-x, -FAR_ROW_Z) };
}

/** From the left to the right, seen from the circle. */
export const MOST_VISITED_BOARD = farPlace(-37.5);
export const TRENDING_BOARD = farPlace(-22.5);
export const MOVERS_BOARD = farPlace(-7.5);
export const RECENTLY_ADDED_BOARD = farPlace(7.5);
export const DEX_BOARD = farPlace(22.5);
export const RWA_BOARD = farPlace(37.5);
export const FAR_BOARDS: readonly PanelPlace[] = [
  MOST_VISITED_BOARD,
  TRENDING_BOARD,
  MOVERS_BOARD,
  RECENTLY_ADDED_BOARD,
  DEX_BOARD,
  RWA_BOARD,
];

/**
 * Bitcoin's candles: beside its box, on the side of its rank (its chart is on the other), a little beyond the boxes, turned
 * to the middle; seen from there, under the next box's chart. Angles from straight ahead of the start, to the left.
 */
const CANDLE_SIZE: Vector3Tuple = [6, 4, 0.25];
const CANDLE_RADIUS = 19.5;
const CANDLE_ANGLE = (51 * Math.PI) / 180;
const candleX = -CANDLE_RADIUS * Math.sin(CANDLE_ANGLE);
const candleZ = CANDLE_RADIUS * Math.cos(CANDLE_ANGLE);
export const CANDLE_BOARD: PanelPlace = {
  position: [candleX, CANDLE_SIZE[1] / 2, candleZ],
  size: CANDLE_SIZE,
  yaw: Math.atan2(-candleX, -candleZ),
};

/** All those where coins to take could be. */
export const MARKET_PANELS: readonly PanelPlace[] = [
  ...INDICATOR_BOARDS,
  LIQUIDATION_BOARD,
  CMC20_BOARD,
  CEX_DEX_BOARD,
  CATEGORY_BOARD,
  CANDLE_BOARD,
  ...FAR_BOARDS,
];

/** The panel that says what the sky and the ground show: on the left when players start, turned to them, beside the way to the gate. */
export const GUIDE_BOARD: PanelPlace = {
  position: [-6.5, 2.975, WORLD_SIZE / 2 + 16],
  size: [6, 5.95, 0.25],
  yaw: 0.5,
};

/** Official CoinMarketCap social links: symmetrically across from the guide board on the right of the forecourt, turned to players. */
export const SOCIALS_BOARD: PanelPlace = {
  position: [6.5, 2.975, WORLD_SIZE / 2 + 16],
  size: [6, 5.95, 0.25],
  yaw: -0.5,
};

/** The circle in the middle of the world, where a copy of a box comes: the boxes stand around it, and nothing in it. */
export const CIRCLE_RADIUS = 10;

/** The desk where a box is asked for, at one end of the circle. */
export const KIOSK: Block = { position: [0, 1.15, 8.5], size: [1.8, 2.3, 0.8], color: CORAL };

/** The ground under each coin to take (COIN_COUNT of them). */
export const COINS: readonly Vector3Tuple[] = [
  // Around the price boxes.
  [0, 0, 14],
  [9, 0, -20],
  [0, 0, -20],
  // Up the steps, up the ramp, and on the platform.
  [-26, 1, -14],
  [-30, 2, -18],
  [-26, 3, -22],
  [26, 1.5, -14],
  [26, 2.96, -22],
  // Across the world.
  [0, 0, -29],
  [-22, 0, -15],
  [-20, 0, 2],
  [-34, 0, 10],
  [-14, 0, 20],
  [0, 0, 34],
  [14, 0, 22],
  [24, 0, -6],
  [22, 0, -17],
  // In the corners.
  [-48, 0, -48],
  [48, 0, -48],
  [48, 0, 48],
  [-48, 0, 48],
];

/** Each tree's place (x, z) and size. */
export const TREES: readonly { x: number; z: number; scale: number }[] = [
  // Between and beside the panels at the far end (keeping the middle sightline open).
  { x: -45, z: -55, scale: 1.2 },
  { x: -30, z: -56, scale: 1.2 },
  { x: -15, z: -56, scale: 1.3 },
  { x: 15, z: -56, scale: 1.2 },
  { x: 30, z: -56, scale: 1.0 },
  { x: 45, z: -55, scale: 1.2 },
  // Around the inner park.
  { x: -30, z: -6, scale: 1 },
  { x: -27, z: 24, scale: 1.2 },
  { x: -31, z: 17, scale: 0.9 },
  { x: 20, z: 31, scale: 1.1 },
  { x: 29, z: 25, scale: 1.3 },
  { x: 32, z: 2, scale: 1 },
  { x: 31, z: -30, scale: 1.2 },
  { x: -31, z: -30, scale: 1.1 },
  // Along the expanded outer edges.
  { x: -50, z: -42, scale: 1.3 },
  { x: -52, z: -12, scale: 1.1 },
  { x: -50, z: 22, scale: 1.2 },
  { x: -52, z: 42, scale: 1.1 },
  { x: 50, z: -42, scale: 1.2 },
  { x: 52, z: -10, scale: 1.3 },
  { x: 50, z: 22, scale: 1.0 },
  { x: 52, z: 42, scale: 1.2 },
];
