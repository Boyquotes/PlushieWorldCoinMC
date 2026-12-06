import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import * as THREE from 'three';
import { createRelay } from '../server/relay.ts';
import {
  BOT_VIEW_SPOTS,
  BotAgent,
  findBotPath,
  isPointClear,
  type BotCoinTarget,
} from '../shared/BotAgent.ts';
import { BotSchedule } from '../shared/BotSchedule.ts';
import {
  CoinDrops,
  MAX_ACTIVE_DROPS,
  MAX_ARRIVAL_COINS,
  MIN_ARRIVAL_COINS,
  combinedWinners,
  generateArrivalDrops,
  type DroppedCoin,
} from '../shared/CoinDrops.ts';
import { CoinRound, DEFAULT_COIN_COUNT } from '../shared/CoinRound.ts';
import { CoinField } from '../src/hunt/CoinField.ts';
import { CoinHunt } from '../src/hunt/CoinHunt.ts';
import { NetworkManager, type NetworkEvents } from '../src/network/NetworkManager.ts';
import type { Pose } from '../src/network/pose.ts';
import { parsePose } from '../src/network/pose.ts';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.ts';
import { PLAYER_PAGE_SIZE, paginatePlayers, type PlayerEntry } from '../src/ui/PlayerList.ts';
import { COIN_PLACES } from '../src/world/coinPlaces.ts';
import {
  CHART_POLES,
  GATE_WIDTH,
  GUIDE_BOARD,
  KIOSK,
  PRICE_BOXES,
  RANK_POLES,
  SOCIALS_BOARD,
  WORLD_SIZE,
} from '../src/world/layout.ts';
import { buildWorld } from '../src/world/World.ts';

async function until(condition: () => boolean, maxMs = 4000) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  assert.fail('timed out waiting for condition');
}

function listenAll(network: NetworkManager) {
  const heard = {
    joined: [] as { peerId: string; name: string }[],
    left: [] as string[],
    poses: [] as [string, Pose][],
    coins: [] as [number, string][],
    drops: [] as DroppedCoin[][],
    takenDrops: [] as [number, string][],
    rounds: 0,
  };
  const events: NetworkEvents = {
    onPeerJoined: (player) => heard.joined.push(player),
    onPeerLeft: (peerId) => heard.left.push(peerId),
    onPose: (peerId, pose) => heard.poses.push([peerId, pose]),
    onCoinTaken: (coin, peerId) => heard.coins.push([coin, peerId]),
    onCoinsDropped: (coins) => heard.drops.push([...coins]),
    onDropTaken: (id, peerId) => heard.takenDrops.push([id, peerId]),
    onNewRound: () => heard.rounds++,
    onBox: () => {},
    onConnectionLost: () => {},
  };
  network.setEvents(events);
  return heard;
}

test('arrival coin showers drop between 10 and 15 coins in open walkable places', async () => {
  const physics = await PhysicsSystem.create();
  buildWorld(new THREE.Scene(), physics);
  for (const { position, size } of [...PRICE_BOXES, ...RANK_POLES, ...CHART_POLES, KIOSK]) {
    physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size));
  }
  for (const board of [GUIDE_BOARD, SOCIALS_BOARD]) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), board.yaw);
    physics.addFixedBox(new THREE.Vector3(...board.position), new THREE.Vector3(...board.size), q);
  }
  const pillarX = (GATE_WIDTH + 1.4) / 2;
  for (const side of [-1, 1]) {
    physics.addFixedBox({ x: side * pillarX, y: 3.5, z: (WORLD_SIZE - 1) / 2 }, { x: 1.4, y: 7, z: 1.4 });
  }
  physics.step(1 / 60);

  const directions = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ] as const;

  for (let trial = 0; trial < 20; trial++) {
    const batch = generateArrivalDrops(1, []);
    assert.ok(
      batch.length >= MIN_ARRIVAL_COINS && batch.length <= MAX_ARRIVAL_COINS,
      `expected 10..15 coins, got ${batch.length}`
    );
    for (const drop of batch) {
      assert.ok(drop.dropHeight >= 10 && drop.dropHeight <= 21);
      const center = new THREE.Vector3(drop.x, drop.y + 0.7, drop.z);
      const ground = physics.raycastWorld(center, new THREE.Vector3(0, -1, 0), 3);
      assert.ok(ground && ground.distance > 0.5 && ground.distance < 0.9, `drop at (${drop.x}, ${drop.z}) not over ground`);
      for (const dir of directions) {
        const wall = physics.raycastWorld(center, new THREE.Vector3(...dir), 0.6);
        assert.equal(wall, null, `drop at (${drop.x}, ${drop.z}) is against a wall`);
      }
    }
  }
});

test('CoinDrops enforces shared collection, giveBack, winner tally, and active cap', () => {
  const drops = new CoinDrops();
  const batch = drops.spawnArrival(DEFAULT_COIN_COUNT);
  assert.ok(batch.length >= MIN_ARRIVAL_COINS && batch.length <= MAX_ARRIVAL_COINS);
  assert.equal(drops.coinsLeft, batch.length);

  assert.equal(drops.take(batch[0].id, 'p1'), true);
  assert.equal(drops.take(batch[0].id, 'p2'), false);
  assert.equal(drops.take(batch[1].id, 'p2'), true);
  assert.equal(drops.countOf('p1'), 1);
  assert.equal(drops.countOf('p2'), 1);

  const round = new CoinRound(5);
  round.take(0, 'p1');
  round.take(1, 'p1');
  assert.deepEqual(combinedWinners(round.taken, drops.taken), { playerIds: ['p1'], coins: 3 });

  // Leaving mid-round gives back the player's dropped coins.
  assert.deepEqual(drops.giveBack('p2', false), [batch[1].id]);
  assert.equal(drops.isTaken(batch[1].id), false);

  // Active drop cap prevents unbounded growth in very long idle rooms.
  for (let i = 0; i < 20; i++) drops.spawnArrival(DEFAULT_COIN_COUNT);
  assert.ok(drops.coinsLeft <= MAX_ACTIVE_DROPS);
});

test('CoinField animates falling drops and allows collection once landed', () => {
  const field = new CoinField(new THREE.Scene());
  const drop: DroppedCoin = { id: 1, x: 2, y: 0, z: 70, dropHeight: 12, delay: 0 };
  field.addDrops([drop]);
  // Still high in the sky at t=0: not touchable from ground.
  assert.deepEqual(field.touchedDropsFrom(new THREE.Vector3(2, 0, 70)), []);
  assert.equal(field.isDropAirborne(1), true);

  // Simulate 2.5 seconds of gravity + bounce so the coin lands cleanly.
  for (let i = 0; i < 150; i++) field.update(1 / 60);
  assert.equal(field.isDropAirborne(1), false);
  assert.deepEqual(field.touchedDropsFrom(new THREE.Vector3(2, 0, 70)), [1]);

  field.hideDrop(1);
  assert.deepEqual(field.touchedDropsFrom(new THREE.Vector3(2, 0, 70)), []);
});

test('CoinHunt combines static and dropped coins in solo mode', () => {
  const field = new CoinField(new THREE.Scene());
  let over = 0;
  let showers = 0;
  const hunt = new CoinHunt(field, {
    onTaken: () => {},
    onDropTaken: () => {},
    onDropsAdded: () => showers++,
    onCounts: () => {},
    onOver: () => over++,
    onNewRound: () => {},
  });
  hunt.start(2);
  hunt.playAlone('me');
  const dropped = hunt.spawnArrivalDrops();
  assert.equal(showers, 1);
  assert.ok(dropped.length >= MIN_ARRIVAL_COINS && dropped.length <= MAX_ARRIVAL_COINS);
  assert.equal(hunt.totalCoins, 2 + dropped.length);

  // Taking only the 2 static coins does not end the round while dropped coins remain.
  hunt.take(0, 'me');
  hunt.take(1, 'me');
  assert.equal(over, 0);
  assert.equal(hunt.isOver, false);

  for (const coin of dropped) hunt.takeDrop(coin.id, 'me');
  assert.equal(hunt.isOver, true);
  assert.equal(over, 1);
  assert.equal(hunt.countOf('me'), 2 + dropped.length);
  hunt.restart(); // cancels scheduled new round timer
});

test('BotSchedule runs solo cycle (spawn -> leave -> return -> leave) and switches for multiplayer', async () => {
  const events: string[] = [];
  const schedule = new BotSchedule(
    {
      onSpawn: () => events.push('spawn'),
      onDespawn: () => events.push('despawn'),
    },
    {
      soloFirstDelayMs: 30,
      soloFirstStayMs: { min: 40, max: 40 },
      soloReturnDelayMs: { min: 35, max: 35 },
      soloReturnStayMs: { min: 40, max: 40 },
      multiIntervalMs: { min: 250, max: 250 },
      multiStayMs: { min: 40, max: 40 },
    }
  );

  // Solo player arrives -> first visit -> leave -> return -> leave.
  schedule.setRealPlayerCount(1);
  await until(() => events.length >= 4);
  assert.deepEqual(events.slice(0, 4), ['spawn', 'despawn', 'spawn', 'despawn']);

  // Second real player joins while waiting -> switches to slower multiIntervalMs (250ms).
  schedule.setRealPlayerCount(2);
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(events.length, 4, 'should wait for multiplayer interval rather than solo return delay');

  // Back to 1 real player -> accelerates back to solo return delay (~35ms).
  schedule.setRealPlayerCount(1);
  await until(() => events.length >= 5);
  assert.equal(events[4], 'spawn');

  // Last real player leaves -> immediately despawns active bot and stops.
  schedule.setRealPlayerCount(0);
  assert.equal(events[5], 'despawn');
  assert.equal(schedule.isBotActive, false);
  schedule.stop();
});

test('BotAgent walks from forecourt through gate into the park and collects coins', () => {
  const bot = new BotAgent('bot-1', 'Mochi', () => 0.5);
  const targets: BotCoinTarget[] = [
    // Airborne drop should not be collected while airborne
    { kind: 'drop', id: 1, x: bot.pose.x, y: 0, z: bot.pose.z, airborne: true },
    // Park coin past the gate
    { kind: 'static', id: 0, x: COIN_PLACES[0][0], y: COIN_PLACES[0][1], z: COIN_PLACES[0][2] },
  ];

  // First step while airborne: does not pick up the airborne coin.
  const firstHit = bot.step(0.05, targets);
  assert.equal(firstHit.length, 0);

  // Once landed, bot collects the nearby drop and then passes through the gate into the park!
  targets[0].airborne = false;
  const collected = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const remaining = targets.filter((t) => !collected.has(`${t.kind}:${t.id}`));
    const hits = bot.step(0.05, remaining);
    for (const hit of hits) collected.add(`${hit.kind}:${hit.id}`);
    // Always stays inside world/forecourt bounds
    assert.ok(Math.abs(bot.pose.x) <= WORLD_SIZE / 2);
    assert.ok(bot.pose.z >= -WORLD_SIZE / 2 && bot.pose.z <= WORLD_SIZE / 2 + 34);
    if (collected.size === targets.length) break;
  }
  assert.equal(collected.size, 2, 'bot should collect forecourt drop and navigate through gate to park coin');
});

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('BotAgent passes cleanly through the CMC gate, avoids dashboards, watches boards/charts, and resumes collecting', () => {
  // All curated viewing spots cover both market dashboards and crypto price charts, and are obstacle-free.
  assert.ok(BOT_VIEW_SPOTS.some((spot) => spot.kind === 'dashboard'));
  assert.ok(BOT_VIEW_SPOTS.some((spot) => spot.kind === 'chart'));
  for (const spot of BOT_VIEW_SPOTS) {
    assert.ok(isPointClear(spot.x, spot.z, 0.75, true), `view spot ${spot.id} should be clear of obstacles`);
  }

  // A* path from forecourt spawn to a coin behind the left dashboard arc stays clear of pillars and dashboards.
  const path = findBotPath(0, 82, -25, 48);
  assert.ok(path.length >= 2);
  for (const [wx, wz] of path.slice(0, -1)) {
    assert.ok(isPointClear(wx, wz, 0.75, true), `waypoint (${wx}, ${wz}) hit an obstacle`);
  }

  // Simulate 90 seconds with full set of static coins: bot passes gate quickly, never hits dashboards,
  // collects coins, pauses to watch at least one dashboard/chart for a few seconds, then continues collecting!
  const bot = new BotAgent('bot-explorer', 'Nova', seededRandom(42));
  const targets: BotCoinTarget[] = COIN_PLACES.slice(0, 21).map(([x, y, z], id) => ({ kind: 'static', id, x, y, z }));
  const collected = new Set<number>();

  let enteredParkAt = -1;
  let watchedSeconds = 0;
  let watchedCount = 0;
  let wasWatching = false;
  let collectedAfterWatching = 0;

  for (let step = 0; step < 1800; step++) {
    const remaining = targets.filter((t) => !collected.has(t.id));
    const hits = bot.step(0.05, remaining);
    for (const hit of hits) {
      collected.add(hit.id);
      if (watchedCount > 0) collectedAfterWatching++;
    }
    if (enteredParkAt < 0 && bot.pose.z < 58) enteredParkAt = step * 0.05;

    // Never clips into any dashboard, pillar, hedge, or solid box while on the ground.
    if (bot.pose.y < 0.3) {
      assert.ok(
        isPointClear(bot.pose.x, bot.pose.z, 0.6, false),
        `bot collided with obstacle at (${bot.pose.x}, ${bot.pose.z}) step ${step}`
      );
    }

    const watching = bot.activity === 'watch-board';
    if (watching) {
      watchedSeconds += 0.05;
      assert.equal(bot.pose.gait, 'idle');
      if (!wasWatching) watchedCount++;
    }
    wasWatching = watching;
  }

  assert.ok(enteredParkAt > 0 && enteredParkAt < 8, `bot should clear CMC gate quickly, took ${enteredParkAt}s`);
  assert.ok(watchedCount >= 1 && watchedSeconds >= 2.5, `bot should watch a dashboard/chart for a few seconds (${watchedSeconds}s)`);
  assert.ok(collectedAfterWatching >= 1, 'bot should continue collecting coins after watching a dashboard');
  assert.ok(collected.size >= 4, `expected bot to collect several coins, got ${collected.size}`);
});

test('paginatePlayers sorts by coins, paginates by 5, and rotates continuously across pages', () => {
  const players: PlayerEntry[] = Array.from({ length: 12 }, (_, i) => ({
    id: `p-${i}`,
    name: `Player ${i + 1}`,
    coins: i % 5,
    isSelf: i === 4,
  }));

  assert.equal(PLAYER_PAGE_SIZE, 5);
  const p0 = paginatePlayers(players, 0);
  const p1 = paginatePlayers(players, 1);
  const p2 = paginatePlayers(players, 2);
  const wrapped = paginatePlayers(players, 3);

  assert.equal(p0.totalPages, 3);
  assert.equal(p0.items.length, 5);
  assert.equal(p0.startRank, 1);
  assert.equal(p0.items[0].isSelf, true); // highest coin count (4), self comes first on tie
  assert.equal(p1.items.length, 5);
  assert.equal(p1.startRank, 6);
  assert.equal(p2.items.length, 2);
  assert.equal(p2.startRank, 11);
  // Continuous wrap back to page 0.
  assert.equal(wrapped.page, 0);
  assert.deepEqual(wrapped.items, p0.items);
});

test('parsePose preserves optional flashlight state for players and omits it for bots', () => {
  const botPose = parsePose({ x: 1, y: 0, z: 2, yaw: 0.5, gait: 'walk', jumps: 0 });
  assert.ok(botPose && botPose.flashlight === undefined);

  const offPose = parsePose({ x: 1, y: 0, z: 2, yaw: 0.5, gait: 'idle', jumps: 0, flashlight: false });
  assert.equal(offPose?.flashlight, false);

  const onPose = parsePose({ x: 1, y: 0, z: 2, yaw: 0.5, gait: 'run', jumps: 1, flashlight: true });
  assert.equal(onPose?.flashlight, true);
});

test('relay drops 10–15 shared coins per arriving player and runs visitor bots', async () => {
  const server = createServer();
  const relay = createRelay({
    maxPeersPerRoom: 2,
    newRoundMs: 50,
    arrivalDrops: true,
    bots: true,
    botTickMs: 25,
    botSchedule: {
      soloFirstDelayMs: 60,
      soloFirstStayMs: { min: 140, max: 140 },
      soloReturnDelayMs: { min: 70, max: 70 },
      soloReturnStayMs: { min: 140, max: 140 },
      multiIntervalMs: { min: 120, max: 120 },
      multiStayMs: { min: 90, max: 90 },
    },
  });
  relay.attach(server, { exclusive: true });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/relay`;

  try {
    const p1 = new NetworkManager(url);
    const h1 = listenAll(p1);
    await p1.createRoom('Alice', 3);

    // Creator receives 10–15 arrival coins.
    assert.ok(p1.drops.length >= MIN_ARRIVAL_COINS && p1.drops.length <= MAX_ARRIVAL_COINS);

    // Solo player: bot spawns after ~60ms, drops 10–15 coins, sends poses, then leaves after ~140ms!
    await until(() => h1.joined.length === 1);
    const bot1 = h1.joined[0];
    assert.ok(bot1.peerId.startsWith('bot-'));
    await until(() => h1.drops.length === 1);
    assert.ok(h1.drops[0].length >= MIN_ARRIVAL_COINS && h1.drops[0].length <= MAX_ARRIVAL_COINS);
    await until(() => h1.poses.some(([id]) => id === bot1.peerId));

    // Player 1 can collect one of the bot's dropped coins!
    const botDropId = h1.drops[0][0].id;
    p1.takeDrop(botDropId);
    await until(() => h1.takenDrops.some(([id, who]) => id === botDropId && who === p1.self.peerId));

    // Bot departs after stay, then a second bot returns after cooldown with another 10–15 coins!
    await until(() => h1.left.includes(bot1.peerId));
    await until(() => h1.joined.length === 2);
    await until(() => h1.drops.length === 2);
    assert.ok(h1.drops[1].length >= MIN_ARRIVAL_COINS && h1.drops[1].length <= MAX_ARRIVAL_COINS);

    // Second real player joins while bot is present (bot must NOT block maxPeersPerRoom: 2!).
    const p2 = new NetworkManager(url);
    const h2 = listenAll(p2);
    await p2.joinRoom(p1.roomCode, 'Bob');
    // p1 gets a new drop shower for Bob's arrival (10–15 coins).
    await until(() => h1.drops.length >= 3);
    const bobArrivalDrops = h1.drops[2];
    assert.ok(bobArrivalDrops.length >= MIN_ARRIVAL_COINS && bobArrivalDrops.length <= MAX_ARRIVAL_COINS);
    // p2 sees fresh falling drops (dropHeight > 0) for their own arrival AND older drops resting (dropHeight === 0).
    assert.ok(p2.drops.some((d) => d.dropHeight > 0));
    assert.ok(p2.drops.some((d) => d.dropHeight === 0));
    // Both p1 and p2 can race for Bob's dropped coin: first one wins!
    const contestedId = bobArrivalDrops[0].id;
    p2.takeDrop(contestedId);
    await until(() => h1.takenDrops.some(([id, who]) => id === contestedId && who === p2.self.peerId));
    await until(() => h2.takenDrops.some(([id, who]) => id === contestedId && who === p2.self.peerId));

    p1.close();
    p2.close();
    await until(() => relay.roomCount() === 0);
  } finally {
    relay.close();
    server.close();
    server.closeAllConnections();
  }
});
