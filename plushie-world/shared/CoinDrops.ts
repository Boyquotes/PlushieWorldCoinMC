import type { Vector3Tuple } from 'three';
import { COIN_PLACES } from '../src/world/coinPlaces.ts';
import {
  BLOCKS,
  CHART_POLES,
  CIRCLE_RADIUS,
  FORECOURT,
  GUIDE_BOARD,
  KIOSK,
  MARKET_PANELS,
  PRICE_BOXES,
  RANK_POLES,
  SOCIALS_BOARD,
  SPAWN,
  TREES,
  WORLD_SIZE,
} from '../src/world/layout.ts';

/** How many coins fall from the sky whenever a player or bot arrives. */
export const MIN_ARRIVAL_COINS = 10;
export const MAX_ARRIVAL_COINS = 15;
/** Upper bound on uncollected dropped coins in one round, to keep long rooms light. */
export const MAX_ACTIVE_DROPS = 120;

const HEDGE_GAP = 4;
const BLOCK_GAP = 1.6;
const TREE_GAP = 2.1;
const COIN_GAP = 2.2;
const CIRCLE_GAP = 1.2;
const BOARD_GAP = 4.2;
const SPAWN_GAP = 2.2;

/** Vertical drop height above the landing spot (meters). */
const MIN_DROP_HEIGHT = 11;
const MAX_DROP_HEIGHT = 20;
/** Staggered release across a shower (seconds). */
const MAX_DROP_DELAY = 0.85;

const PARK_REACH = WORLD_SIZE / 2 - HEDGE_GAP;
const FORECOURT_MIN_Z = WORLD_SIZE / 2 + 3.5;
const FORECOURT_MAX_Z = WORLD_SIZE / 2 + FORECOURT.depth - 4;
const FORECOURT_HALF_X = FORECOURT.width / 2 - 2.5;

/** A coin that falls from the sky when a player or bot arrives. */
export interface DroppedCoin {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Meters above `y` where the fall starts (0 when already resting on the ground). */
  dropHeight: number;
  /** Seconds before it starts falling, so a shower cascades instead of dropping in one sheet. */
  delay: number;
}

/** An object that can report round winners. */
export interface WinnerSource {
  winners(): { playerIds: string[]; coins: number };
}

/** Picks 10 to 15 open landing spots: some right in front of the entrance, the rest across the park. */
export function generateArrivalDrops(
  startId: number,
  occupied: readonly [number, number][],
  random: () => number = Math.random,
  count?: number
): DroppedCoin[] {
  const total = count ?? MIN_ARRIVAL_COINS + Math.floor(random() * (MAX_ARRIVAL_COINS - MIN_ARRIVAL_COINS + 1));
  if (total <= 0) return [];

  const taken: [number, number][] = [...occupied];
  const drops: DroppedCoin[] = [];
  // Roughly 40% in the forecourt so arriving players immediately see coins raining right in front of them.
  const forecourtGoal = Math.min(total, Math.max(3, Math.round(total * 0.4)));

  for (let i = 0; i < total; i++) {
    const preferForecourt = i < forecourtGoal;
    const spot = findDropSpot(preferForecourt, taken, random) ?? findDropSpot(!preferForecourt, taken, random);
    if (!spot) break;
    taken.push(spot);
    drops.push({
      id: startId + drops.length,
      x: roundCoord(spot[0]),
      y: 0,
      z: roundCoord(spot[1]),
      dropHeight: roundCoord(MIN_DROP_HEIGHT + random() * (MAX_DROP_HEIGHT - MIN_DROP_HEIGHT)),
      delay: roundCoord(random() * MAX_DROP_DELAY),
    });
  }
  return drops;
}

function findDropSpot(
  inForecourt: boolean,
  occupied: readonly [number, number][],
  random: () => number
): [number, number] | null {
  for (let attempt = 0; attempt < 80; attempt++) {
    const [x, z] = inForecourt ? sampleForecourt(random) : samplePark(random);
    if (isValidDropSpot(x, z, inForecourt, occupied)) return [x, z];
  }
  return null;
}

function sampleForecourt(random: () => number): [number, number] {
  const x = (random() * 2 - 1) * FORECOURT_HALF_X;
  const z = FORECOURT_MIN_Z + random() * (FORECOURT_MAX_Z - FORECOURT_MIN_Z);
  return [x, z];
}

function samplePark(random: () => number): [number, number] {
  // Bias toward the front/center park so players both at the gate and around the circle see the shower.
  const wide = random() < 0.3;
  const reachX = wide ? PARK_REACH : 36;
  const minZ = wide ? -PARK_REACH : -28;
  const maxZ = PARK_REACH;
  const x = (random() * 2 - 1) * reachX;
  const z = minZ + random() * (maxZ - minZ);
  return [x, z];
}

export function isValidDropSpot(
  x: number,
  z: number,
  inForecourt: boolean,
  occupied: readonly [number, number][]
): boolean {
  const isFar = (ox: number, oz: number, gap: number) => Math.hypot(x - ox, z - oz) >= gap;

  if (!occupied.every(([ox, oz]) => isFar(ox, oz, COIN_GAP))) return false;

  if (inForecourt) {
    return (
      Math.abs(x) <= FORECOURT_HALF_X &&
      z >= FORECOURT_MIN_Z &&
      z <= FORECOURT_MAX_Z &&
      isFar(SPAWN[0], SPAWN[2], SPAWN_GAP) &&
      isFar(GUIDE_BOARD.position[0], GUIDE_BOARD.position[2], BOARD_GAP) &&
      isFar(SOCIALS_BOARD.position[0], SOCIALS_BOARD.position[2], BOARD_GAP)
    );
  }

  return (
    Math.abs(x) <= PARK_REACH &&
    Math.abs(z) <= PARK_REACH &&
    isFar(0, 0, CIRCLE_RADIUS + CIRCLE_GAP) &&
    TREES.every((tree) => isFar(tree.x, tree.z, TREE_GAP)) &&
    MARKET_PANELS.every(({ position, size }) => isFar(position[0], position[2], size[0] / 2 + BLOCK_GAP)) &&
    [...BLOCKS, ...PRICE_BOXES, ...RANK_POLES, ...CHART_POLES, KIOSK].every(
      ({ position, size }) =>
        Math.abs(x - position[0]) >= size[0] / 2 + BLOCK_GAP || Math.abs(z - position[2]) >= size[2] / 2 + BLOCK_GAP
    )
  );
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Dynamic falling coins of the current round: shared between the relay and every browser. */
export class CoinDrops {
  private readonly coins = new Map<number, DroppedCoin>();
  private readonly owners = new Map<number, string>();
  private nextId = 1;

  get totalCount(): number {
    return this.coins.size;
  }

  get coinsLeft(): number {
    return this.coins.size - this.owners.size;
  }

  get isOver(): boolean {
    return this.coinsLeft === 0;
  }

  get all(): DroppedCoin[] {
    return [...this.coins.values()];
  }

  get uncollected(): DroppedCoin[] {
    return this.all.filter(({ id }) => !this.owners.has(id));
  }

  get taken(): [id: number, playerId: string][] {
    return [...this.owners];
  }

  get(id: number): DroppedCoin | undefined {
    return this.coins.get(id);
  }

  isTaken(id: number): boolean {
    return this.owners.has(id);
  }

  /** Generates and registers 10 to 15 arrival coins (respecting `MAX_ACTIVE_DROPS`). */
  spawnArrival(staticCount: number, random: () => number = Math.random): DroppedCoin[] {
    const budget = MAX_ACTIVE_DROPS - this.coinsLeft;
    if (budget <= 0) return [];
    const wanted = MIN_ARRIVAL_COINS + Math.floor(random() * (MAX_ARRIVAL_COINS - MIN_ARRIVAL_COINS + 1));
    const count = Math.min(wanted, budget);
    const occupied: [number, number][] = [
      ...COIN_PLACES.slice(0, staticCount).map(([x, , z]: Vector3Tuple): [number, number] => [x, z]),
      ...this.uncollected.map(({ x, z }): [number, number] => [x, z]),
    ];
    const created = generateArrivalDrops(this.nextId, occupied, random, count);
    this.add(created);
    return created;
  }

  /** Adds coins received from the relay (or generated locally). */
  add(drops: readonly DroppedCoin[]) {
    for (const drop of drops) {
      this.coins.set(drop.id, drop);
      if (drop.id >= this.nextId) this.nextId = drop.id + 1;
    }
  }

  take(id: number, playerId: string): boolean {
    if (!this.coins.has(id) || this.owners.has(id)) return false;
    this.owners.set(id, playerId);
    return true;
  }

  countOf(playerId: string): number {
    let count = 0;
    for (const owner of this.owners.values()) if (owner === playerId) count++;
    return count;
  }

  /** A player left mid-round: their dropped coins reappear to be taken again. */
  giveBack(playerId: string, roundOver: boolean): number[] {
    if (roundOver) return [];
    const returned: number[] = [];
    for (const [id, owner] of this.owners) {
      if (owner === playerId) returned.push(id);
    }
    for (const id of returned) this.owners.delete(id);
    return returned;
  }

  /** Snapshot for a late-joining player: older coins are already resting on the ground (`dropHeight: 0`). */
  snapshotForJoiner(freshIds: ReadonlySet<number>): DroppedCoin[] {
    return this.all.map((drop) => (freshIds.has(drop.id) ? drop : { ...drop, dropHeight: 0, delay: 0 }));
  }

  restart() {
    this.coins.clear();
    this.owners.clear();
    this.nextId = 1;
  }
}

/** Combines static round coins and dropped coins to determine the round's winner(s). */
export function combinedWinners(
  staticTaken: readonly [number, string][],
  dropTaken: readonly [number, string][]
): { playerIds: string[]; coins: number } {
  const counts = new Map<string, number>();
  for (const [, owner] of staticTaken) counts.set(owner, (counts.get(owner) ?? 0) + 1);
  for (const [, owner] of dropTaken) counts.set(owner, (counts.get(owner) ?? 0) + 1);
  const coins = Math.max(0, ...counts.values());
  return { playerIds: [...counts.keys()].filter((id) => counts.get(id) === coins), coins };
}

/** Validates a dropped coin payload coming over the wire. */
export function parseDroppedCoin(value: unknown): DroppedCoin | null {
  if (!value || typeof value !== 'object') return null;
  const { id, x, y, z, dropHeight, delay } = value as DroppedCoin;
  if (!Number.isInteger(id) || id <= 0) return null;
  if (![x, y, z, dropHeight, delay].every(Number.isFinite)) return null;
  if (dropHeight < 0 || delay < 0) return null;
  return { id, x, y, z, dropHeight, delay };
}
