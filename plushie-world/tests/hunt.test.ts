import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CoinRound, DEFAULT_COIN_COUNT, MAX_COIN_COUNT } from '../shared/CoinRound.ts';
import { language } from '../src/i18n/language.ts';
import { LANGUAGES } from '../src/i18n/languages.ts';
import { announcement } from '../src/hunt/announcement.ts';
import { CoinField, coinCenter } from '../src/hunt/CoinField.ts';
import { MAP_COIN_VARIANTS, createCoinBodyGeometry, createCoinFaceGeometry } from '../src/hunt/coinModel.ts';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.ts';
import { COIN_PLACES } from '../src/world/coinPlaces.ts';
import { CHART_POLES, CIRCLE_RADIUS, COINS, KIOSK, PRICE_BOXES, RANK_POLES, SPAWN } from '../src/world/layout.ts';
import { buildWorld } from '../src/world/World.ts';

/** A round where each player took that many coins. */
function roundOf(counts: Record<string, number>): CoinRound {
  const round = new CoinRound();
  let coin = 0;
  for (const [player, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) round.take(coin++, player);
  }
  return round;
}

const nameOf = (id: string) => ({ b: 'Player 2', c: 'Player 3' })[id] ?? null;

test('there is a place for each coin, in the open, over ground', async () => {
  assert.equal(COINS.length, DEFAULT_COIN_COUNT);
  assert.equal(COIN_PLACES.length, MAX_COIN_COUNT);
  const physics = await PhysicsSystem.create();
  buildWorld(new THREE.Scene(), physics);
  for (const { position, size } of [...PRICE_BOXES, ...RANK_POLES, ...CHART_POLES, KIOSK]) physics.addFixedBox(new THREE.Vector3(...position), new THREE.Vector3(...size));
  physics.step(1 / 60);
  const directions = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as const;
  COIN_PLACES.forEach((place, coin) => {
    const center = coinCenter(coin);
    const ground = physics.raycastWorld(center, new THREE.Vector3(0, -1, 0), 3);
    assert.ok(ground && ground.distance > 0.5 && ground.distance < 0.9, `coin ${coin} at ${place}: ${ground?.distance}`);
    // A player fits there.
    for (const direction of directions) {
      const wall = physics.raycastWorld(center, new THREE.Vector3(...direction), 0.6);
      assert.equal(wall, null, `coin ${coin} at ${place} is against a wall`);
    }
  });
});

test('coins are never on one another, nor where players appear', () => {
  const places = COIN_PLACES.map((place) => new THREE.Vector3(...place));
  places.forEach((place, coin) => {
    assert.ok(Math.hypot(place.x, place.z) > CIRCLE_RADIUS, `coin ${coin} is in the circle`);
    assert.ok(place.distanceTo(new THREE.Vector3(...SPAWN)) > 4, `coin ${coin} is at the start`);
    for (const other of places.slice(coin + 1)) assert.ok(place.distanceTo(other) > 2);
  });
});

test('a game has the coins asked for, and no more', () => {
  const field = new CoinField(new THREE.Scene());
  field.fill(3);
  assert.deepEqual(field.touchedFrom(new THREE.Vector3(...COINS[2])), [2]);
  assert.deepEqual(field.touchedFrom(new THREE.Vector3(...COINS[3])), []);
});

// English.
language.choose(LANGUAGES[0]);

test('touching a coin takes it, once', () => {
  const field = new CoinField(new THREE.Scene());
  field.fill(DEFAULT_COIN_COUNT);
  assert.deepEqual(field.touchedFrom(new THREE.Vector3(...COINS[4])), [4]);
  assert.deepEqual(field.touchedFrom(new THREE.Vector3(0, 0, 12)), []);
  field.hide(4);
  assert.deepEqual(field.touchedFrom(new THREE.Vector3(...COINS[4])), []);
});

test('the winner has the most coins', () => {
  assert.equal(announcement(roundOf({ a: 12, b: 9 }), 'a', nameOf), 'You win! Coins: 12');
  assert.equal(announcement(roundOf({ a: 9, b: 12 }), 'a', nameOf), 'Player 2 wins! Coins: 12');
  assert.equal(announcement(roundOf({ z: 21 }), 'a', nameOf), 'a player who left wins! Coins: 21');
  assert.equal(
    announcement(roundOf({ a: 7, b: 7, c: 7 }), 'a', nameOf),
    'Tie between You, Player 2, and Player 3! Coins each: 7'
  );
});

test('a player who leaves gives their coins back, unless the round is over', () => {
  const round = roundOf({ a: 2, b: 3 });
  assert.deepEqual(round.giveBack('b'), [2, 3, 4]);
  assert.equal(round.coinsLeft, DEFAULT_COIN_COUNT - 2);
  const over = roundOf({ a: 10, b: 11 });
  assert.deepEqual(over.giveBack('b'), []);
  assert.deepEqual(over.winners(), { playerIds: ['b'], coins: 11 });
});

test('refined coin geometry has sculpted raised rims and double-sided logo faces', () => {
  const body = createCoinBodyGeometry();
  const face = createCoinFaceGeometry();
  body.computeBoundingBox();
  face.computeBoundingBox();
  assert.ok(body.boundingBox && face.boundingBox);
  // Medallion faces sit recessed inside the sculpted rim thickness and diameter.
  assert.ok(face.boundingBox.max.z > 0.02 && face.boundingBox.min.z < -0.02);
  assert.ok(face.boundingBox.max.z < body.boundingBox.max.z);
  assert.ok(face.boundingBox.max.x < body.boundingBox.max.x);
  // Both front (+Z) and back (-Z) face normals exist.
  const normals = face.attributes.normal;
  let hasFront = false;
  let hasBack = false;
  for (let i = 0; i < normals.count; i++) {
    if (normals.getZ(i) > 0.9) hasFront = true;
    if (normals.getZ(i) < -0.9) hasBack = true;
  }
  assert.ok(hasFront && hasBack);
  body.dispose();
  face.dispose();
});

test('coins randomly display logos of all cryptos present on the map and hide cleanly', () => {
  const mapIds = new Set(PRICE_BOXES.map(({ id }) => id));
  assert.deepEqual(
    MAP_COIN_VARIANTS.map(({ id }) => id),
    PRICE_BOXES.map(({ id }) => id)
  );

  const scene = new THREE.Scene();
  const field = new CoinField(scene);
  field.fill(DEFAULT_COIN_COUNT);
  field.addDrops([
    { id: 1, x: 2, y: 0, z: 70, dropHeight: 0, delay: 0 },
    { id: 2, x: 5, y: 0, z: 70, dropHeight: 0, delay: 0 },
  ]);

  const seenStatic = new Set<number>();
  for (let coin = 0; coin < DEFAULT_COIN_COUNT; coin++) {
    const id = field.cryptoIdOf(coin);
    assert.ok(id !== null && mapIds.has(id), `coin ${coin} should have a map crypto id`);
    seenStatic.add(id);
  }
  // Across 21 coins, every map crypto appears at least once.
  assert.equal(seenStatic.size, mapIds.size);
  assert.ok(mapIds.has(field.dropCryptoIdOf(1)!));
  assert.ok(mapIds.has(field.dropCryptoIdOf(2)!));

  // Updating renders all visible static + drop medallion faces, and hiding drops their face count.
  field.update(1 / 60);
  const faceMeshes = scene.children.filter((obj): obj is THREE.InstancedMesh => obj instanceof THREE.InstancedMesh).slice(2);
  const totalFaces = () => faceMeshes.reduce((sum, mesh) => sum + mesh.count, 0);
  assert.equal(totalFaces(), DEFAULT_COIN_COUNT + 2);

  field.hide(0);
  field.hideDrop(1);
  field.update(1 / 60);
  assert.equal(totalFaces(), DEFAULT_COIN_COUNT);

  field.dispose();
});
