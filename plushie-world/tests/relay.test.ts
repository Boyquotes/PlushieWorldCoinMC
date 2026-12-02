import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createRelay } from '../server/relay.ts';
import { NetworkManager, type NetworkEvents } from '../src/network/NetworkManager.ts';
import { parsePose, type Pose } from '../src/network/pose.ts';

const server = createServer();
const relay = createRelay({ maxPeersPerRoom: 3 });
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
  const heard = { joined: [] as string[], left: [] as string[], poses: [] as Pose[], lost: 0 };
  const events: NetworkEvents = {
    onPeerJoined: (peerId) => heard.joined.push(peerId),
    onPeerLeft: (peerId) => heard.left.push(peerId),
    onPose: (_peerId, pose) => heard.poses.push(pose),
    onConnectionLost: () => heard.lost++,
  };
  network.setEvents(events);
  return heard;
}

const POSE: Pose = { x: 1, y: 2, z: 3, yaw: 0.5, gait: 'run' };

test('players of a room see each other come, move, and leave', async () => {
  const [first, second] = [new NetworkManager(url), new NetworkManager(url)];
  const heard = listen(first);
  await first.createRoom();
  assert.match(first.roomCode, /^[A-Z2-9]{6}$/);

  await second.joinRoom(` ${first.roomCode.toLowerCase()} `);
  assert.equal(second.peers.size, 1);
  await until(() => heard.joined.length === 1);

  second.sendPose(POSE);
  await until(() => heard.poses.length === 1);
  assert.deepEqual(heard.poses[0], POSE);

  second.close();
  await until(() => heard.left.length === 1);
  assert.equal(first.peers.size, 0);
  first.close();
  await until(() => relay.roomCount() === 0);
});

test('the room stays when its creator leaves', async () => {
  const [first, second] = [new NetworkManager(url), new NetworkManager(url)];
  await first.createRoom();
  await second.joinRoom(first.roomCode);
  const heard = listen(second);
  first.close();
  await until(() => heard.left.length === 1);
  assert.equal(heard.lost, 0);
  second.close();
});

test('an unknown or full room is refused', async () => {
  await assert.rejects(new NetworkManager(url).joinRoom('ZZZZZZ'), /No room/);

  const players = Array.from({ length: 4 }, () => new NetworkManager(url));
  await players[0].createRoom();
  await players[1].joinRoom(players[0].roomCode);
  await players[2].joinRoom(players[0].roomCode);
  await assert.rejects(players[3].joinRoom(players[0].roomCode), /full/);
  for (const player of players) player.close();
});

test('only valid poses are read', () => {
  assert.deepEqual(parsePose(POSE), POSE);
  for (const bad of [null, 'pose', {}, { ...POSE, x: 'far' }, { ...POSE, y: null }, { ...POSE, gait: 'fly' }]) {
    assert.equal(parsePose(bad), null);
  }
});
