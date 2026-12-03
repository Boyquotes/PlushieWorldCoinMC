import type { Vector3Tuple } from 'three';
import { MAX_COIN_COUNT } from '../../shared/CoinRound.ts';
import { BLOCKS, CHART_POLES, CIRCLE_RADIUS, COINS, INDICATOR_BOARDS, KIOSK, PRICE_BOXES, RANK_POLES, SPAWN, TREES, WORLD_SIZE } from './layout.ts';

/** Kept free between a coin and the hedge, a block, a tree, another coin, and where players appear. */
const HEDGE_GAP = 4;
const BLOCK_GAP = 1.5;
const TREE_GAP = 2;
const COIN_GAP = 3;
const SPAWN_GAP = 5;
/** No coin in the circle, nor this near to it. */
const CIRCLE_GAP = 1;

/** The ground under every coin there can be: those of the layout, then others in the open. A game uses the first ones. */
export const COIN_PLACES: readonly Vector3Tuple[] = addOpenPlaces(COINS, MAX_COIN_COUNT);

function addOpenPlaces(first: readonly Vector3Tuple[], count: number): Vector3Tuple[] {
  const places = [...first];
  const random = createRandom(21);
  const reach = WORLD_SIZE / 2 - HEDGE_GAP;
  while (places.length < count) {
    const x = (random() * 2 - 1) * reach;
    const z = (random() * 2 - 1) * reach;
    if (isOpen(x, z, places)) places.push([x, 0, z]);
  }
  return places;
}

function isOpen(x: number, z: number, places: readonly Vector3Tuple[]): boolean {
  const isFar = (otherX: number, otherZ: number, gap: number) => Math.hypot(x - otherX, z - otherZ) >= gap;
  return (
    isFar(0, 0, CIRCLE_RADIUS + CIRCLE_GAP) &&
    isFar(SPAWN[0], SPAWN[2], SPAWN_GAP) &&
    TREES.every((tree) => isFar(tree.x, tree.z, TREE_GAP)) &&
    INDICATOR_BOARDS.every(({ position, size }) => isFar(position[0], position[2], size[0] / 2 + BLOCK_GAP)) &&
    places.every((place) => isFar(place[0], place[2], COIN_GAP)) &&
    [...BLOCKS, ...PRICE_BOXES, ...RANK_POLES, ...CHART_POLES, KIOSK].every(
      ({ position, size }) =>
        Math.abs(x - position[0]) >= size[0] / 2 + BLOCK_GAP || Math.abs(z - position[2]) >= size[2] / 2 + BLOCK_GAP
    )
  );
}

/** Numbers from 0 to 1 that look random but are the same in every browser, so that all players see the same coins. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
