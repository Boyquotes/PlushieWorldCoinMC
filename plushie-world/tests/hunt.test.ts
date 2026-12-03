import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CoinRound, DEFAULT_COIN_COUNT, MAX_COIN_COUNT } from '../shared/CoinRound.ts';
import { language } from '../src/i18n/language.ts';
import { LANGUAGES } from '../src/i18n/languages.ts';
import { announcement } from '../src/hunt/announcement.ts';
import { CoinField, coinCenter } from '../src/hunt/CoinField.ts';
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
