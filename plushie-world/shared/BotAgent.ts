import type { Gait } from '../src/player/gait.ts';
import {
  BLOCKS,
  CHART_POLES,
  FORECOURT,
  GATE_WIDTH,
  GUIDE_BOARD,
  KIOSK,
  MARKET_PANELS,
  PRICE_BOXES,
  RANK_POLES,
  SOCIALS_BOARD,
  SPAWN,
  TREES,
  WORLD_SIZE,
  chartBoardOf,
  type PanelPlace,
} from '../src/world/layout.ts';

/** Friendly names cycled for arriving visitor bots. */
export const BOT_NAMES: readonly string[] = [
  'Mochi',
  'Pixel',
  'Boba',
  'Kiko',
  'Nova',
  'Tofu',
  'Pip',
  'Lumi',
  'Yuzu',
  'Nori',
  'Poko',
  'Sora',
];

/** Matches `Pose` in src/network/pose.ts so bots look identical to remote players. */
export interface BotPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  gait: Gait;
  jumps: number;
}

/** A collectible coin that the bot can chase and pick up. */
export interface BotCoinTarget {
  kind: 'static' | 'drop';
  id: number;
  x: number;
  y: number;
  z: number;
  /** True while a dropped coin is still high in the air. */
  airborne?: boolean;
}

export type BotActivity = 'collect' | 'visit-board' | 'watch-board';

export interface ViewSpot {
  readonly id: string;
  readonly kind: 'dashboard' | 'chart';
  readonly x: number;
  readonly z: number;
  readonly lookYaw: number;
  readonly inForecourt: boolean;
}

const PLAYER_HEIGHT = 1.8;
const PLAYER_RADIUS = 0.6;
/** Matches CoinField's TAKE_DISTANCE so bots collect at the same reach as real players. */
const TAKE_DISTANCE = 1.3;
const COIN_HOVER_CENTER = 0.25 + PLAYER_HEIGHT / 4;

/** Fair, human-like speeds (slightly below human max run 13 m/s so players can win sprints!). */
const WALK_SPEED = 5.4;
const RUN_SPEED = 9.8;
const JUMP_SPEED = 9.5;
const GRAVITY = 22.2;

/** Hedge wall between park (z < 59.5) and forecourt (z > 59.5), with the CoinMarketCap portico gate at the center. */
const HEDGE_Z = (WORLD_SIZE - 1) / 2; // 59.5
const HEDGE_HALF_DEPTH = 0.5;
const PORTICO_PILLAR_HALF = 0.7;
const PORTICO_PILLAR_X = (GATE_WIDTH + PORTICO_PILLAR_HALF * 2) / 2; // 5.2
/** Inner clear half-width between the two stone portico pillars (4.5m). */
const GATE_INNER_HALF = GATE_WIDTH / 2; // 4.5

const PARK_INNER = WORLD_SIZE / 2 - 1; // 59
const FORECOURT_INNER_X = FORECOURT.width / 2 - 1; // 15
const FORECOURT_INNER_Z = WORLD_SIZE / 2 + FORECOURT.depth - 1; // 93

/** Physical clearance (solid push-out) vs navigation clearance (comfortable A* routing around dashboards & pillars). */
const SOLID_MARGIN = PLAYER_RADIUS + 0.18;
const NAV_MARGIN = PLAYER_RADIUS + 0.55;
const SOFT_MARGIN = NAV_MARGIN + 1.0;

interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
}

interface BoxObstacle {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
}

/** Oriented rectangle matching Three.js BoxGeometry rotated around Y by `yaw`. */
interface ObbObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
}

/** Exact oriented boxes for every dashboard panel (market panels, guide board, socials board). */
const PANEL_OBBS: readonly ObbObstacle[] = [...MARKET_PANELS, GUIDE_BOARD, SOCIALS_BOARD].map(({ position, size, yaw }) => ({
  x: position[0],
  z: position[2],
  halfW: size[0] / 2,
  halfD: size[2] / 2,
  cos: Math.cos(yaw),
  sin: Math.sin(yaw),
}));

/** Ground-level axis-aligned boxes that are always solid (lone blocks, price boxes, poles, kiosk, portico pillars). */
const SOLID_BOXES: readonly BoxObstacle[] = [
  ...BLOCKS.slice(5),
  ...PRICE_BOXES,
  ...RANK_POLES,
  ...CHART_POLES,
  KIOSK,
  { position: [-PORTICO_PILLAR_X, 3.5, HEDGE_Z], size: [1.4, 7, 1.4], color: 0 },
  { position: [PORTICO_PILLAR_X, 3.5, HEDGE_Z], size: [1.4, 7, 1.4], color: 0 },
].map(({ position, size }) => ({
  x: position[0],
  z: position[2],
  halfX: size[0] / 2,
  halfZ: size[2] / 2,
}));

/** Elevated structures (tall steps + raised platform) avoided during normal ground routing unless climbing them. */
const ELEVATED_BOXES: readonly BoxObstacle[] = [
  BLOCKS[1], // 2m step
  BLOCKS[2], // 3m step
  BLOCKS[4], // 2.96m raised platform
].map(({ position, size }) => ({
  x: position[0],
  z: position[2],
  halfX: size[0] / 2,
  halfZ: size[2] / 2,
}));

/** Tree trunks. */
const TREE_CIRCLES: readonly CircleObstacle[] = TREES.map(({ x, z, scale }) => ({
  x,
  z,
  radius: 0.45 * scale,
}));

/** Tests whether a circle of `margin` at `(x, z)` is clear of hedges, pillars, dashboards, boxes, and trees. */
export function isPointClear(x: number, z: number, margin: number, avoidElevated = false): boolean {
  // Outer hedges of park (z < HEDGE_Z) and forecourt (z > HEDGE_Z)
  if (z < -PARK_INNER + margin || z > FORECOURT_INNER_Z - margin) return false;
  if (z <= HEDGE_Z - HEDGE_HALF_DEPTH - margin) {
    if (Math.abs(x) > PARK_INNER - margin) return false;
  } else if (z >= HEDGE_Z + HEDGE_HALF_DEPTH + margin) {
    if (Math.abs(x) > FORECOURT_INNER_X - margin) return false;
  } else {
    // Inside the gate band: must stay cleanly inside the CoinMarketCap portico opening.
    if (Math.abs(x) > GATE_INNER_HALF - margin) return false;
  }

  for (const obb of PANEL_OBBS) {
    const dx = x - obb.x;
    const dz = z - obb.z;
    const lx = dx * obb.cos - dz * obb.sin;
    const lz = dx * obb.sin + dz * obb.cos;
    if (Math.abs(lx) < obb.halfW + margin && Math.abs(lz) < obb.halfD + margin) return false;
  }

  for (const box of SOLID_BOXES) {
    if (Math.abs(x - box.x) < box.halfX + margin && Math.abs(z - box.z) < box.halfZ + margin) return false;
  }

  if (avoidElevated) {
    for (const box of ELEVATED_BOXES) {
      if (Math.abs(x - box.x) < box.halfX + margin && Math.abs(z - box.z) < box.halfZ + margin) return false;
    }
  }

  for (const tree of TREE_CIRCLES) {
    if (Math.hypot(x - tree.x, z - tree.z) < tree.radius + margin) return false;
  }

  return true;
}

/** Checks that a straight segment `(ax, az) -> (bx, bz)` stays clear of all obstacles. */
function isSegmentClear(ax: number, az: number, bx: number, bz: number, margin: number, avoidElevated: boolean): boolean {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / 0.6));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!isPointClear(ax + (bx - ax) * t, az + (bz - az) * t, margin, avoidElevated)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Precomputed 2D A* navigation grid (1.5 m cells over the park + forecourt)
// ---------------------------------------------------------------------------

const CELL = 1.5;
const GRID_MIN_X = -60;
const GRID_MIN_Z = -60;
const GRID_COLS = Math.ceil(WORLD_SIZE / CELL); // 80
const GRID_ROWS = Math.ceil((WORLD_SIZE + FORECOURT.depth) / CELL); // 103
const GRID_SIZE = GRID_COLS * GRID_ROWS;

/** 0 = blocked, 1 = open walkway, 2 = walkable but close to a wall/dashboard/pillar (soft cost). */
const NAV_GRID = new Uint8Array(GRID_SIZE);

for (let row = 0; row < GRID_ROWS; row++) {
  const z = GRID_MIN_Z + (row + 0.5) * CELL;
  for (let col = 0; col < GRID_COLS; col++) {
    const x = GRID_MIN_X + (col + 0.5) * CELL;
    if (!isPointClear(x, z, NAV_MARGIN, true)) continue;
    NAV_GRID[row * GRID_COLS + col] = isPointClear(x, z, SOFT_MARGIN, true) ? 1 : 2;
  }
}

function worldToCell(x: number, z: number): [col: number, row: number] {
  const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor((x - GRID_MIN_X) / CELL)));
  const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((z - GRID_MIN_Z) / CELL)));
  return [col, row];
}

function cellCenter(col: number, row: number): [number, number] {
  return [GRID_MIN_X + (col + 0.5) * CELL, GRID_MIN_Z + (row + 0.5) * CELL];
}

function nearestWalkableCell(x: number, z: number): [number, number] | null {
  const [sc, sr] = worldToCell(x, z);
  if (NAV_GRID[sr * GRID_COLS + sc] > 0) return [sc, sr];
  let best: [number, number] | null = null;
  let bestDist = Infinity;
  for (let radius = 1; radius <= 7; radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.abs(dr) !== radius && Math.abs(dc) !== radius) continue;
        const c = sc + dc;
        const r = sr + dr;
        if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) continue;
        if (NAV_GRID[r * GRID_COLS + c] === 0) continue;
        const [cx, cz] = cellCenter(c, r);
        const d = Math.hypot(cx - x, cz - z);
        if (d < bestDist) {
          bestDist = d;
          best = [c, r];
        }
      }
    }
    if (best) return best;
  }
  return null;
}

const NEIGHBORS: readonly [dc: number, dr: number, cost: number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/** Finds a smooth, obstacle-free 2D path from `(startX, startZ)` to `(goalX, goalZ)`. */
export function findBotPath(startX: number, startZ: number, goalX: number, goalZ: number): [number, number][] {
  if (isSegmentClear(startX, startZ, goalX, goalZ, NAV_MARGIN, true)) {
    return [[goalX, goalZ]];
  }

  const startCell = nearestWalkableCell(startX, startZ);
  const goalCell = nearestWalkableCell(goalX, goalZ);
  if (!startCell || !goalCell) return [[goalX, goalZ]];

  const startIdx = startCell[1] * GRID_COLS + startCell[0];
  const goalIdx = goalCell[1] * GRID_COLS + goalCell[0];
  if (startIdx === goalIdx) return [[goalX, goalZ]];

  const gScore = new Float32Array(GRID_SIZE);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(GRID_SIZE);
  cameFrom.fill(-1);
  const closed = new Uint8Array(GRID_SIZE);

  // Binary min-heap storing [fScore, cellIndex] in parallel arrays.
  const heapF: number[] = [];
  const heapIdx: number[] = [];

  const pushHeap = (f: number, idx: number) => {
    let i = heapF.length;
    heapF.push(f);
    heapIdx.push(idx);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heapF[parent] <= f) break;
      heapF[i] = heapF[parent];
      heapIdx[i] = heapIdx[parent];
      i = parent;
    }
    heapF[i] = f;
    heapIdx[i] = idx;
  };

  const popHeap = (): number => {
    const top = heapIdx[0];
    const lastF = heapF.pop()!;
    const lastIdx = heapIdx.pop()!;
    if (heapF.length > 0) {
      let i = 0;
      const n = heapF.length;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < n && heapF[left] < lastF) smallest = left;
        if (right < n && heapF[right] < (smallest === i ? lastF : heapF[smallest])) smallest = right;
        if (smallest === i) break;
        heapF[i] = heapF[smallest];
        heapIdx[i] = heapIdx[smallest];
        i = smallest;
      }
      heapF[i] = lastF;
      heapIdx[i] = lastIdx;
    }
    return top;
  };

  gScore[startIdx] = 0;
  pushHeap(Math.hypot(goalCell[0] - startCell[0], goalCell[1] - startCell[1]), startIdx);

  let found = false;
  while (heapIdx.length > 0) {
    const current = popHeap();
    if (current === goalIdx) {
      found = true;
      break;
    }
    if (closed[current]) continue;
    closed[current] = 1;

    const cc = current % GRID_COLS;
    const cr = (current - cc) / GRID_COLS;
    const curG = gScore[current];

    for (const [dc, dr, stepCost] of NEIGHBORS) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
      const nIdx = nr * GRID_COLS + nc;
      if (closed[nIdx]) continue;
      const cellState = NAV_GRID[nIdx];
      if (cellState === 0) continue;
      // Prevent diagonal corner-cutting past a dashboard edge or pillar.
      if (dc !== 0 && dr !== 0) {
        if (NAV_GRID[cr * GRID_COLS + nc] === 0 || NAV_GRID[nr * GRID_COLS + cc] === 0) continue;
      }
      const proximityPenalty = cellState === 2 ? 0.65 : 0;
      const tentativeG = curG + stepCost + proximityPenalty;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        const h = Math.hypot(goalCell[0] - nc, goalCell[1] - nr);
        pushHeap(tentativeG + h, nIdx);
      }
    }
  }

  if (!found) return [[goalX, goalZ]];

  // Reconstruct raw grid path.
  const raw: [number, number][] = [];
  let cursor = goalIdx;
  while (cursor !== -1 && cursor !== startIdx) {
    const c = cursor % GRID_COLS;
    const r = (cursor - c) / GRID_COLS;
    raw.push(cellCenter(c, r));
    cursor = cameFrom[cursor];
  }
  raw.reverse();
  raw.push([goalX, goalZ]);

  // Smooth via line-of-sight string-pulling so bots walk in clean curves rather than grid steps.
  const smoothed: [number, number][] = [];
  let anchorX = startX;
  let anchorZ = startZ;
  let i = 0;
  while (i < raw.length) {
    let farthest = i;
    for (let j = raw.length - 1; j > i; j--) {
      const margin = j === raw.length - 1 ? SOLID_MARGIN + 0.15 : NAV_MARGIN - 0.1;
      if (isSegmentClear(anchorX, anchorZ, raw[j][0], raw[j][1], margin, true)) {
        farthest = j;
        break;
      }
    }
    const next = raw[farthest];
    smoothed.push(next);
    anchorX = next[0];
    anchorZ = next[1];
    i = farthest + 1;
  }

  return smoothed;
}

// ---------------------------------------------------------------------------
// Curated viewing spots in front of dashboards and crypto price charts
// ---------------------------------------------------------------------------

function buildViewSpots(): readonly ViewSpot[] {
  const spots: ViewSpot[] = [];

  const addPanelSpot = (id: string, panel: PanelPlace) => {
    const [px, , pz] = panel.position;
    const nx = Math.sin(panel.yaw);
    const nz = Math.cos(panel.yaw);
    for (const dist of [3.8, 4.4, 3.2, 5.0]) {
      const x = px + nx * dist;
      const z = pz + nz * dist;
      if (isPointClear(x, z, NAV_MARGIN, true)) {
        spots.push({
          id,
          kind: 'dashboard',
          x: round2(x),
          z: round2(z),
          lookYaw: Math.atan2(px - x, pz - z),
          inForecourt: z > HEDGE_Z,
        });
        return;
      }
    }
  };

  MARKET_PANELS.forEach((panel, index) => addPanelSpot(`market-${index}`, panel));
  addPanelSpot('guide', GUIDE_BOARD);
  addPanelSpot('socials', SOCIALS_BOARD);

  for (const box of PRICE_BOXES) {
    const { board } = chartBoardOf(box);
    const [bx, , bz] = board.position;
    // Charts display on both ±Z faces; pick a clear spot in front of the chart facing it.
    const candidates: [number, number][] = [
      [bx, bz + 4.4],
      [bx, bz - 4.4],
      [box.position[0] * 0.72, box.position[2] * 0.72],
      [box.position[0] * 1.28, box.position[2] * 1.28],
    ];
    for (const [x, z] of candidates) {
      if (isPointClear(x, z, NAV_MARGIN, true)) {
        spots.push({
          id: `chart-${box.symbol}`,
          kind: 'chart',
          x: round2(x),
          z: round2(z),
          lookYaw: Math.atan2(bx - x, bz - z),
          inForecourt: false,
        });
        break;
      }
    }
  }

  return spots;
}

/** All reachable dashboard and crypto chart viewing positions in the world. */
export const BOT_VIEW_SPOTS: readonly ViewSpot[] = buildViewSpots();

// ---------------------------------------------------------------------------
// BotAgent: walks, runs, jumps, collects random coins, and watches dashboards
// ---------------------------------------------------------------------------

/**
 * Navigates cleanly through the CoinMarketCap gate and around every dashboard using A* pathfinding,
 * collects coins in a natural random order, and occasionally pauses to watch a market dashboard
 * or crypto price chart before continuing to collect coins.
 */
export class BotAgent {
  readonly peerId: string;
  readonly name: string;

  private x: number;
  private y = 0;
  private z: number;
  private vy = 0;
  private yaw = Math.PI;
  private gait: Gait = 'idle';
  private jumps = 0;

  private readonly random: () => number;
  private state: BotActivity = 'collect';
  private targetKey: string | null = null;
  private goalPoint: [number, number] | null = null;
  private path: [number, number][] = [];
  private pathIndex = 0;

  private currentSpot: ViewSpot | null = null;
  private watchLeft = 0;
  private readonly recentSpots: string[] = [];
  private coinsUntilWatch: number;

  private runMode = true;
  private nextJumpIn = 4;
  private progressTimer = 0;
  private lastCheckX: number;
  private lastCheckZ: number;
  private readonly skippedTargets = new Map<string, number>();
  private elapsed = 0;

  constructor(peerId: string, name: string, random: () => number = Math.random) {
    this.peerId = peerId;
    this.name = name;
    this.random = random;
    const spread = () => (this.random() * 2 - 1) * 2;
    this.x = SPAWN[0] + spread();
    this.z = SPAWN[2] + spread();
    this.lastCheckX = this.x;
    this.lastCheckZ = this.z;
    this.nextJumpIn = 3 + this.random() * 5;
    // Grab 2–3 coins first (so the bot heads into the park right away) before its first dashboard stop.
    this.coinsUntilWatch = 2 + Math.floor(this.random() * 2);
  }

  get activity(): BotActivity {
    return this.state;
  }

  get watchingSpot(): ViewSpot | null {
    return this.state === 'watch-board' || this.state === 'visit-board' ? this.currentSpot : null;
  }

  get pose(): BotPose {
    return {
      x: round2(this.x),
      y: round2(this.y),
      z: round2(this.z),
      yaw: round2(this.yaw),
      gait: this.gait,
      jumps: this.jumps,
    };
  }

  /**
   * Advances the bot by `dt` seconds and returns any targets it just touched.
   */
  step(dt: number, targets: readonly BotCoinTarget[]): BotCoinTarget[] {
    const stepDt = Math.min(Math.max(dt, 0.001), 0.15);
    this.elapsed += stepDt;

    for (const [key, until] of this.skippedTargets) {
      if (this.elapsed >= until) this.skippedTargets.delete(key);
    }

    // Watching a dashboard or crypto price graph for a few seconds.
    if (this.state === 'watch-board') {
      this.watchLeft -= stepDt;
      if (this.currentSpot) {
        // Turn gently toward the dashboard/chart with a tiny curious head-scan sway.
        const sway = Math.sin(this.elapsed * 1.4) * 0.12;
        this.turnToward(this.currentSpot.lookYaw + sway, stepDt);
      }
      const floorY = groundHeightAt(this.x, this.z);
      this.stepVertical(stepDt, floorY);
      this.gait = this.y > floorY + 0.08 ? 'air' : 'idle';
      if (this.watchLeft <= 0) {
        this.resumeCollecting();
      }
      return this.touchedTargets(targets);
    }

    const goal = this.ensureGoal(targets);
    if (!goal) {
      const floorY = groundHeightAt(this.x, this.z);
      this.stepVertical(stepDt, floorY);
      this.gait = this.y > floorY + 0.08 ? 'air' : 'idle';
      return this.touchedTargets(targets);
    }

    // Advance along the smoothed A* waypoints.
    while (this.pathIndex < this.path.length - 1) {
      const wp = this.path[this.pathIndex];
      if (Math.hypot(wp[0] - this.x, wp[1] - this.z) < 0.9) this.pathIndex++;
      else break;
    }

    const waypoint = this.path[this.pathIndex] ?? goal;
    let dx = waypoint[0] - this.x;
    let dz = waypoint[1] - this.z;
    const distToWp = Math.hypot(dx, dz);
    const distToGoal = Math.hypot(goal[0] - this.x, goal[1] - this.z);

    // Arrived at a dashboard/chart viewing spot: pause and watch it for a few seconds!
    if (this.state === 'visit-board' && distToGoal < 0.75) {
      this.state = 'watch-board';
      this.watchLeft = 3.0 + this.random() * 3.0;
      this.path = [];
      this.goalPoint = null;
      this.gait = 'idle';
      this.stepVertical(stepDt, groundHeightAt(this.x, this.z));
      return this.touchedTargets(targets);
    }

    if (distToWp < 0.2) {
      this.gait = 'idle';
      this.stepVertical(stepDt, groundHeightAt(this.x, this.z));
      return this.collectAndReact(targets);
    }

    dx /= distToWp;
    dz /= distToWp;

    // Slow down to a walk as we approach a dashboard/chart so it looks natural.
    const shouldRun = this.state === 'visit-board' ? distToGoal > 6.5 && this.runMode : this.runMode;
    const speed = shouldRun ? RUN_SPEED : WALK_SPEED;
    const move = Math.min(speed * stepDt, distToWp);

    const nextX = this.x + dx * move;
    const nextZ = this.z + dz * move;
    const [resolvedX, resolvedZ] = pushOutOfObstacles(nextX, nextZ, this.z, this.y > 0.35);
    this.x = resolvedX;
    this.z = resolvedZ;
    this.turnToward(Math.atan2(dx, dz), stepDt);

    const floorY = groundHeightAt(this.x, this.z);

    // Jump when climbing steps or occasionally for fun on open stretches.
    this.nextJumpIn -= stepDt;
    const onGround = this.y <= floorY + 0.06 && this.vy <= 0;
    const needsStepJump = floorY > this.y + 0.25 && onGround;
    const playfulJump = onGround && this.nextJumpIn <= 0 && shouldRun && distToGoal > 8 && Math.abs(this.z - HEDGE_Z) > 4;
    if (needsStepJump || playfulJump) {
      this.vy = JUMP_SPEED;
      this.jumps++;
      this.nextJumpIn = 5 + this.random() * 6;
    }

    this.stepVertical(stepDt, floorY);
    this.gait = this.y > floorY + 0.1 ? 'air' : shouldRun ? 'run' : 'walk';

    // Stuck / oscillation safety net: every 1.4s confirm net progress away from the last checkpoint.
    this.progressTimer += stepDt;
    if (this.progressTimer >= 1.4) {
      const netMoved = Math.hypot(this.x - this.lastCheckX, this.z - this.lastCheckZ);
      this.progressTimer = 0;
      this.lastCheckX = this.x;
      this.lastCheckZ = this.z;
      if (netMoved < 1.2) {
        if (this.state === 'collect' && this.targetKey) {
          this.skippedTargets.set(this.targetKey, this.elapsed + 8);
          this.targetKey = null;
        } else if (this.state === 'visit-board') {
          this.resumeCollecting();
        }
        this.clearPath();
      }
    }

    return this.collectAndReact(targets);
  }

  private collectAndReact(targets: readonly BotCoinTarget[]): BotCoinTarget[] {
    const touched = this.touchedTargets(targets);
    if (touched.length === 0) return touched;

    if (this.targetKey && touched.some((t) => targetIdKey(t) === this.targetKey)) {
      this.targetKey = null;
      this.clearPath();
    }

    this.coinsUntilWatch -= touched.length;
    if (this.state === 'collect' && this.coinsUntilWatch <= 0 && BOT_VIEW_SPOTS.length > 0) {
      this.startVisitingBoard();
    }
    return touched;
  }

  private startVisitingBoard() {
    const inPark = this.z < HEDGE_Z;
    // Prefer dashboards/crypto charts in the park once inside, and avoid recently watched ones.
    const pool = BOT_VIEW_SPOTS.filter((spot) => !this.recentSpots.includes(spot.id) && (!inPark || !spot.inForecourt));
    const candidates = pool.length > 0 ? pool : BOT_VIEW_SPOTS;
    const spot = candidates[Math.floor(this.random() * candidates.length)];
    if (!spot) return;

    this.state = 'visit-board';
    this.currentSpot = spot;
    this.targetKey = null;
    this.recentSpots.push(spot.id);
    if (this.recentSpots.length > 4) this.recentSpots.shift();
    this.runMode = this.random() < 0.5;
    this.setGoal(spot.x, spot.z);
  }

  private resumeCollecting() {
    this.state = 'collect';
    this.currentSpot = null;
    this.targetKey = null;
    this.coinsUntilWatch = 2 + Math.floor(this.random() * 3);
    this.progressTimer = 0;
    this.lastCheckX = this.x;
    this.lastCheckZ = this.z;
    this.clearPath();
  }

  private ensureGoal(targets: readonly BotCoinTarget[]): [number, number] | null {
    if (this.state === 'visit-board' && this.currentSpot) {
      if (!this.goalPoint) this.setGoal(this.currentSpot.x, this.currentSpot.z);
      return this.goalPoint;
    }

    // Keep chasing the current coin target if it is still available.
    if (this.targetKey) {
      const current = targets.find((t) => targetIdKey(t) === this.targetKey && !this.skippedTargets.has(this.targetKey));
      if (current) {
        const { point, directClimb } = this.approachPointFor(current);
        if (!this.goalPoint || Math.hypot(this.goalPoint[0] - point[0], this.goalPoint[1] - point[1]) > 0.5) {
          this.setGoal(point[0], point[1], directClimb);
        }
        return this.goalPoint;
      }
      this.targetKey = null;
      this.clearPath();
    }

    const picked = this.pickRandomCoin(targets);
    if (picked) {
      this.targetKey = targetIdKey(picked);
      const dist = Math.hypot(picked.x - this.x, picked.z - this.z);
      this.runMode = dist > 6 || picked.kind === 'drop' || this.random() < 0.65;
      const { point, directClimb } = this.approachPointFor(picked);
      this.setGoal(point[0], point[1], directClimb);
      return this.goalPoint;
    }

    // No coins left (between rounds): stroll over to watch a dashboard or crypto graph!
    if (BOT_VIEW_SPOTS.length > 0) {
      this.startVisitingBoard();
      return this.goalPoint;
    }
    return null;
  }

  /** Picks a coin randomly: mixes nearby/dropped coins with random exploration across the map. */
  private pickRandomCoin(targets: readonly BotCoinTarget[]): BotCoinTarget | null {
    const available = targets.filter((t) => !this.skippedTargets.has(targetIdKey(t)));
    if (available.length === 0) return null;

    // Prefer ground coins over high platform/step coins most of the time.
    const groundCoins = available.filter((t) => t.y <= 0.5);
    const pool = groundCoins.length > 0 && this.random() < 0.85 ? groundCoins : available;

    // Sort by distance so we can blend opportunistic nearby pickups with random map-wide roaming.
    const byDistance = [...pool].sort(
      (a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z)
    );

    // If a landed coin is very close (e.g. right beside spawn or on our path), grab it immediately.
    const closest = byDistance[0];
    if (!closest.airborne && Math.hypot(closest.x - this.x, closest.z - this.z) < 5) {
      return closest;
    }

    // 50% of the time pick randomly among the closest 4 coins; 50% pick completely randomly from all coins!
    if (this.random() < 0.5) {
      const nearCount = Math.min(4, byDistance.length);
      return byDistance[Math.floor(this.random() * nearCount)];
    }
    return pool[Math.floor(this.random() * pool.length)];
  }

  /** Guides the bot to the ramp entrance or first step when aiming for an elevated coin. */
  private approachPointFor(target: BotCoinTarget): { point: [number, number]; directClimb: boolean } {
    if (target.y > 0.5 && target.x > 18) {
      const onRampCorridor = Math.abs(this.x - 26) <= 1.8 && this.z >= -19.2 && this.z <= -6.8;
      if (this.y < 0.35 && !onRampCorridor) return { point: [26, -7.8], directClimb: false };
      return { point: [target.x, target.z], directClimb: true };
    }
    if (target.y > 0.5 && target.x < -20) {
      const onStepsZone = this.x >= -32.2 && this.x <= -23.8 && this.z >= -24.2 && this.z <= -10.2;
      if (this.y < 0.5 && !onStepsZone) return { point: [-26, -11.2], directClimb: false };
      return { point: [target.x, target.z], directClimb: true };
    }
    return { point: [target.x, target.z], directClimb: false };
  }

  private setGoal(x: number, z: number, directClimb = false) {
    this.goalPoint = [x, z];
    this.path = directClimb ? [[x, z]] : findBotPath(this.x, this.z, x, z);
    this.pathIndex = 0;
  }

  private clearPath() {
    this.goalPoint = null;
    this.path = [];
    this.pathIndex = 0;
  }

  private turnToward(targetYaw: number, dt: number) {
    const turn = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
    this.yaw += turn * (1 - Math.exp(-10 * dt));
  }

  private stepVertical(dt: number, floorY: number) {
    if (this.y > floorY || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= floorY) {
        this.y = floorY;
        this.vy = 0;
      }
    } else {
      this.y = floorY;
    }
  }

  private touchedTargets(targets: readonly BotCoinTarget[]): BotCoinTarget[] {
    const midY = this.y + PLAYER_HEIGHT / 2;
    return targets.filter((target) => {
      if (target.airborne) return false;
      const coinY = target.y + COIN_HOVER_CENTER;
      return Math.hypot(target.x - this.x, coinY - midY, target.z - this.z) < TAKE_DISTANCE;
    });
  }
}

function targetIdKey(target: BotCoinTarget): string {
  return `${target.kind}:${target.id}`;
}

/** Floor elevation for the 3 steps, the ramp, and the raised platform (0 everywhere else). */
function groundHeightAt(x: number, z: number): number {
  if (x >= 23.8 && x <= 28.2 && z <= -9.0 && z >= -19.0) {
    const t = Math.max(0, Math.min(1, (-9.0 - z) / 9.8));
    return t * 2.96;
  }
  if (x >= 21.8 && x <= 30.2 && z >= -25.4 && z <= -18.6) return 2.96;
  if (x >= -28.2 && x <= -23.8 && z >= -16.2 && z <= -11.8) return 1.0;
  if (x >= -32.2 && x <= -27.8 && z >= -20.2 && z <= -15.8) return 2.0;
  if (x >= -28.2 && x <= -23.8 && z >= -24.2 && z <= -19.8) return 3.0;
  return 0;
}

/** Keeps the bot cleanly outside hedges, portico pillars, oriented dashboard panels, boxes, and tree trunks. */
function pushOutOfObstacles(x: number, z: number, prevZ: number, onElevated: boolean): [number, number] {
  const m = SOLID_MARGIN;

  // Hedge between park and forecourt, open only between the CoinMarketCap portico pillars.
  const hedgeNorth = HEDGE_Z - HEDGE_HALF_DEPTH - m;
  const hedgeSouth = HEDGE_Z + HEDGE_HALF_DEPTH + m;
  if (z > hedgeNorth && z < hedgeSouth && Math.abs(x) > GATE_INNER_HALF - m) {
    z = prevZ >= HEDGE_Z ? hedgeSouth : hedgeNorth;
  }

  // Outer perimeter hedges.
  if (z >= HEDGE_Z) {
    x = Math.max(-FORECOURT_INNER_X + m, Math.min(FORECOURT_INNER_X - m, x));
    z = Math.min(FORECOURT_INNER_Z - m, z);
  } else {
    x = Math.max(-PARK_INNER + m, Math.min(PARK_INNER - m, x));
    z = Math.max(-PARK_INNER + m, z);
  }

  // Oriented dashboard panels (exact OBB push-out).
  for (const obb of PANEL_OBBS) {
    const dx = x - obb.x;
    const dz = z - obb.z;
    const lx = dx * obb.cos - dz * obb.sin;
    const lz = dx * obb.sin + dz * obb.cos;
    const limitW = obb.halfW + m;
    const limitD = obb.halfD + m;
    if (Math.abs(lx) < limitW && Math.abs(lz) < limitD) {
      const overlapX = limitW - Math.abs(lx);
      const overlapZ = limitD - Math.abs(lz);
      let nlx = lx;
      let nlz = lz;
      if (overlapX < overlapZ) nlx += lx >= 0 ? overlapX : -overlapX;
      else nlz += lz >= 0 ? overlapZ : -overlapZ;
      x = obb.x + nlx * obb.cos + nlz * obb.sin;
      z = obb.z - nlx * obb.sin + nlz * obb.cos;
    }
  }

  // Axis-aligned solid boxes (price boxes, poles, kiosk, lone blocks, portico pillars).
  const boxes = onElevated ? SOLID_BOXES : [...SOLID_BOXES, ...ELEVATED_BOXES];
  for (const box of boxes) {
    const dx = x - box.x;
    const dz = z - box.z;
    const limitX = box.halfX + m;
    const limitZ = box.halfZ + m;
    if (Math.abs(dx) < limitX && Math.abs(dz) < limitZ) {
      const overlapX = limitX - Math.abs(dx);
      const overlapZ = limitZ - Math.abs(dz);
      if (overlapX < overlapZ) x += dx >= 0 ? overlapX : -overlapX;
      else z += dz >= 0 ? overlapZ : -overlapZ;
    }
  }

  // Tree trunks.
  for (const tree of TREE_CIRCLES) {
    const dx = x - tree.x;
    const dz = z - tree.z;
    const minDist = tree.radius + m;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist) {
      if (dist < 0.001) x += minDist;
      else {
        x = tree.x + (dx / dist) * minDist;
        z = tree.z + (dz / dist) * minDist;
      }
    }
  }

  return [x, z];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
