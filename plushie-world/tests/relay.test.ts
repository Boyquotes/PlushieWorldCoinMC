import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createRelay } from '../server/relay.ts';
import { DEFAULT_COIN_COUNT, MAX_COIN_COUNT, normalizeCoinCount } from '../shared/CoinRound.ts';
import { normalizeName } from '../shared/protocol.ts';
import { NetworkManager, type NetworkEvents } from '../src/network/NetworkManager.ts';
import { parsePose, type Pose } from '../src/network/pose.ts';

const server = createServer();
const relay = createRelay({ maxPeersPerRoom: 3, newRoundMs: 50, arrivalDrops: false, bots: false });
let url = '';

before(async () => {
  relay.attach(server, { exclusive: true });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/relay`;
});

after(() => {
  relay.close();
  server.close();
  server.closeAllConnections();
});

async function until(condition: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail('timed out');
}

/** Records what a player hears of the others. */
function listen(network: NetworkManager) {
  const heard = { joined: [] as string[], left: [] as string[], poses: [] as Pose[], coins: [] as [number, string][], rounds: 0, boxes: [] as (number | null)[], lost: 0 };
  const events: NetworkEvents = {
    onPeerJoined: ({ peerId }) => heard.joined.push(peerId),
    onPeerLeft: (peerId) => heard.left.push(peerId),
    onPose: (_peerId, pose) => heard.poses.push(pose),
    onCoinTaken: (coin, peerId) => heard.coins.push([coin, peerId]),
    onNewRound: () => heard.rounds++,
    onBox: (coinId) => heard.boxes.push(coinId),
    onConnectionLost: () => heard.lost++,
  };
  network.setEvents(events);
  return heard;
}

const POSE: Pose = { x: 1, y: 2, z: 3, yaw: 0.5, gait: 'run', jumps: 4 };

test('players of a room see each other come, move, and leave', async () => {
  const [first, second] = [new NetworkManager(url), new NetworkManager(url)];
  const heard = listen(first);
  await first.createRoom('', DEFAULT_COIN_COUNT);
  assert.match(first.roomCode, /^[A-Z2-9]{6}$/);

  await second.joinRoom(` ${first.roomCode.toLowerCase()} `, '');
  assert.deepEqual(second.others, [first.self]);
  assert.deepEqual([first.self.name, second.self.name], ['Player 1', 'Player 2']);
  await until(() => heard.joined.length === 1);

  second.sendPose(POSE);
  await until(() => heard.poses.length === 1);
  assert.deepEqual(heard.poses[0], POSE);

  second.close();
  await until(() => heard.left.length === 1);
  first.close();
  await until(() => relay.roomCount() === 0);
});

test('the room stays when its creator leaves', async () => {
  const [first, second] = [new NetworkManager(url), new NetworkManager(url)];
  await first.createRoom('', DEFAULT_COIN_COUNT);
  await second.joinRoom(first.roomCode, '');
  const heard = listen(second);
  first.close();
  await until(() => heard.left.length === 1);
  assert.equal(heard.lost, 0);
  second.close();
});

test('an unknown or full room is refused', async () => {
  await assert.rejects(new NetworkManager(url).joinRoom('ZZZZZZ', ''), /No room/);

  const players = Array.from({ length: 4 }, () => new NetworkManager(url));
  await players[0].createRoom('', DEFAULT_COIN_COUNT);
  await players[1].joinRoom(players[0].roomCode, '');
  await players[2].joinRoom(players[0].roomCode, '');
  await assert.rejects(players[3].joinRoom(players[0].roomCode, ''), /full/);
  for (const player of players) player.close();
});

test('only valid poses are read', () => {
  assert.deepEqual(parsePose(POSE), POSE);
  for (const bad of [null, 'pose', {}, { ...POSE, x: 'far' }, { ...POSE, y: null }, { ...POSE, gait: 'fly' }, { ...POSE, jumps: 'x' }]) {
    assert.equal(parsePose(bad), null);
  }
});

test('a coin goes to the first who takes it, and everyone hears of it', async () => {
  const [first, second, late] = [new NetworkManager(url), new NetworkManager(url), new NetworkManager(url)];
  const [heard, heardToo] = [listen(first), listen(second)];
  await first.createRoom('', DEFAULT_COIN_COUNT);
  await second.joinRoom(first.roomCode, '');

  first.takeCoin(3);
  await until(() => heardToo.coins.length === 1);
  second.takeCoin(3);
  second.takeCoin(DEFAULT_COIN_COUNT);
  second.takeCoin(-1);
  second.takeCoin(5);
  await until(() => heard.coins.length === 2);
  const taken = [[3, first.self.peerId], [5, second.self.peerId]];
  assert.deepEqual(heard.coins, taken);
  assert.deepEqual(heardToo.coins, taken);

  await late.joinRoom(first.roomCode, '');
  assert.deepEqual(late.coins, taken);

  // Coins of those who leave are to be taken again.
  second.close();
  await until(() => heard.left.length === 1);
  first.takeCoin(5);
  await until(() => heard.coins.length === 3);
  first.close();
  late.close();
});

test('a new round starts after the last coin', async () => {
  const player = new NetworkManager(url);
  const heard = listen(player);
  await player.createRoom('', DEFAULT_COIN_COUNT);
  for (let coin = 0; coin < DEFAULT_COIN_COUNT; coin++) player.takeCoin(coin);
  await until(() => heard.rounds === 1);
  assert.equal(heard.coins.length, DEFAULT_COIN_COUNT);
  player.takeCoin(0);
  await until(() => heard.coins.length === DEFAULT_COIN_COUNT + 1);
  player.close();
});

test('numbers of those who left are given again', async () => {
  const players = Array.from({ length: 4 }, () => new NetworkManager(url));
  await players[0].createRoom('', DEFAULT_COIN_COUNT);
  await players[1].joinRoom(players[0].roomCode, '');
  await players[2].joinRoom(players[0].roomCode, '');
  const heard = listen(players[0]);
  players[1].close();
  await until(() => heard.left.length === 1);
  await players[3].joinRoom(players[0].roomCode, '');
  assert.equal(players[3].self.name, 'Player 2');
  for (const player of players) player.close();
});

test('players have the name they chose, and two of a room never the same', async () => {
  const [first, second, third] = [new NetworkManager(url), new NetworkManager(url), new NetworkManager(url)];
  await first.createRoom('  Nico  ', DEFAULT_COIN_COUNT);
  await second.joinRoom(first.roomCode, 'nico');
  await third.joinRoom(first.roomCode, 'Zoé');
  assert.deepEqual([first, second, third].map(({ self }) => self.name), ['Nico', 'nico (2)', 'Zoé']);
  assert.deepEqual(third.others, [first.self, second.self]);
  for (const player of [first, second, third]) player.close();
});

test('names are short, on one line, and visible', () => {
  assert.equal(normalizeName(' a\n\tb\u202e\u0000 '), 'a b');
  assert.equal(normalizeName('x'.repeat(40)), 'x'.repeat(16));
  for (const none of ['   ', '\u200b', 42, null, undefined]) assert.equal(normalizeName(none), '');
});

test('the room plays with the number of coins its creator chose', async () => {
  const [first, second] = [new NetworkManager(url), new NetworkManager(url)];
  const heard = listen(second);
  await first.createRoom('', 2);
  await second.joinRoom(first.roomCode, '');
  assert.deepEqual([first.coinCount, second.coinCount], [2, 2]);
  first.takeCoin(2);
  first.takeCoin(1);
  first.takeCoin(0);
  await until(() => heard.rounds === 1);
  assert.deepEqual(heard.coins.map(([coin]) => coin), [1, 0]);
  first.close();
  second.close();
});

test('only numbers of coins that can be played', () => {
  assert.deepEqual([1, 21, 100].map(normalizeCoinCount), [1, 21, 100]);
  assert.deepEqual([0, -5, 2.4, 1e9].map(normalizeCoinCount), [1, 1, 2, MAX_COIN_COUNT]);
  for (const bad of [NaN, Infinity, '50', null, undefined]) assert.equal(normalizeCoinCount(bad), DEFAULT_COIN_COUNT);
});

test('all the players of a room have the same box in the circle', async () => {
  const [first, second, late] = [new NetworkManager(url), new NetworkManager(url), new NetworkManager(url)];
  const [heard, heardToo] = [listen(first), listen(second)];
  await first.createRoom('', DEFAULT_COIN_COUNT);
  await second.joinRoom(first.roomCode, '');
  assert.equal(second.box, null);
  second.chooseBox(-1);
  second.chooseBox(1.5);
  second.chooseBox('<b>' as unknown as number);
  second.chooseBox(5426);
  first.chooseBox(null);
  await until(() => heard.boxes.length === 2);
  first.chooseBox(1958);
  await until(() => heard.boxes.length === 3 && heardToo.boxes.length === 3);
  assert.equal(heard.boxes.at(-1), 1958);
  assert.deepEqual(heard.boxes, heardToo.boxes);
  assert.ok(heard.boxes.includes(5426) && heard.boxes.includes(null));
  await late.joinRoom(first.roomCode, '');
  assert.equal(late.box, 1958);
  for (const player of [first, second, late]) player.close();
});
