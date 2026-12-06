// WebSocket relay: rooms with short codes. It forwards each player's messages to the others in the room and stamps
// them with the sender's id, so nobody can speak for someone else. It also runs what must be the same for all:
// the coin hunt (when two players reach a coin together, someone must say who was first), the falling arrival coins,
// the visitor bots, and the box in the circle. A room lasts until its last real player leaves.
import { randomInt, randomUUID } from 'node:crypto';
import type { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { BOT_NAMES, BotAgent, type BotCoinTarget } from '../shared/BotAgent.ts';
import { BotSchedule, type BotScheduleConfig } from '../shared/BotSchedule.ts';
import { CoinDrops, type DroppedCoin } from '../shared/CoinDrops.ts';
import { CoinRound, NEW_ROUND_MS, normalizeCoinCount } from '../shared/CoinRound.ts';
import {
  RELAY_PATH,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  normalizeName,
  normalizeRoomCode,
  type Refusal,
  type RelayReply,
  type RoomPlayer,
} from '../shared/protocol.ts';
import { COIN_PLACES } from '../src/world/coinPlaces.ts';

export interface RelayOptions {
  maxPeersPerRoom?: number;
  maxRooms?: number;
  /** Largest message, in bytes. */
  maxPayload?: number;
  /** Per player; faster senders are disconnected. */
  messagesPerSecond?: number;
  /** Ping interval; players that miss a ping are dropped. */
  heartbeatMs?: number;
  /** Between the last coin taken and the next round. */
  newRoundMs?: number;
  /** Drop 10–15 shared falling coins whenever a player or bot arrives (default: true). */
  arrivalDrops?: boolean;
  /** Spawn periodic visitor bots (default: true). */
  bots?: boolean;
  /** Custom bot arrival/departure timings (defaults tuned for coin-collector games). */
  botSchedule?: Partial<BotScheduleConfig>;
  /** How often the server steps the active bot and sends its pose (ms). */
  botTickMs?: number;
}

interface Room {
  code: string;
  /** Real connected players only (bots never block slots or keep empty rooms alive). */
  peers: Map<string, Client>;
  coins: CoinRound;
  drops: CoinDrops;
  /** Timestamp (ms) when each dropped coin reaches ground height, so bots don't grab coins mid-sky. */
  dropLandAt: Map<number, number>;
  /** Arrival showers queued if someone entered during the end-of-round celebration. */
  pendingArrivalDrops: number;
  /** The coin whose box is in the circle. */
  box: number | null;
  newRoundTimer?: NodeJS.Timeout;
  bot: BotAgent | null;
  botSchedule: BotSchedule;
  botLoop?: NodeJS.Timeout;
  botLastTick: number;
  botLastPoseJson: string;
  botLastPoseAt: number;
  botNameIndex: number;
}

interface Client {
  socket: WebSocket;
  peerId: string;
  /** In their room: the lowest one free when they entered. */
  number: number;
  name: string;
  room: Room | null;
  isAlive: boolean;
  /** Messages received since `windowStart`, for the rate limit. */
  windowStart: number;
  messageCount: number;
}

/** A player further behind than this is dropped: the server would otherwise buffer for them without limit. */
const MAX_BUFFERED_BYTES = 1024 * 1024;
const MAX_COIN_ID = 999_999_999;
/** Matches the client's falling coin gravity (m/s^2). */
const DROP_GRAVITY = 24;
const BOT_KEEPALIVE_MS = 1000;

function toPlayer({ peerId, name }: Pick<Client, 'peerId' | 'name'>): RoomPlayer {
  return { peerId, name };
}

export function createRelay(options: RelayOptions = {}) {
  const {
    maxPeersPerRoom = 8,
    maxRooms = 1000,
    maxPayload = 4 * 1024,
    messagesPerSecond = 60,
    heartbeatMs = 25_000,
    newRoundMs = NEW_ROUND_MS,
    arrivalDrops = true,
    bots = true,
    botSchedule: botScheduleConfig,
    botTickMs = 67,
  } = options;
  const sockets = new WebSocketServer({ noServer: true, maxPayload, perMessageDeflate: false });
  const rooms = new Map<string, Room>();
  const clients = new Set<Client>();

  function send(client: Client, reply: RelayReply) {
    if (client.socket.readyState !== client.socket.OPEN) return;
    if (client.socket.bufferedAmount > MAX_BUFFERED_BYTES) client.socket.terminate();
    else client.socket.send(JSON.stringify(reply));
  }

  function fail(client: Client, message: string, refusal?: Refusal) {
    send(client, { op: 'error', message, refusal });
  }

  function sendToAll(room: Room, reply: RelayReply) {
    for (const peer of room.peers.values()) send(peer, reply);
  }

  function sendToOthers(client: Client, room: Room, reply: RelayReply) {
    for (const peer of room.peers.values()) if (peer !== client) send(peer, reply);
  }

  function isRoomOver(room: Room): boolean {
    return room.coins.isOver && room.drops.isOver;
  }

  function newRoomCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
  }

  /** Spawns 10–15 falling coins for an arriving player or bot, or queues them if celebrating between rounds. */
  function spawnArrivalCoins(room: Room): DroppedCoin[] {
    if (!arrivalDrops) return [];
    if (room.newRoundTimer) {
      room.pendingArrivalDrops = Math.min(2, room.pendingArrivalDrops + 1);
      return [];
    }
    const created = room.drops.spawnArrival(room.coins.coinCount);
    const now = Date.now();
    for (const drop of created) {
      const fallSec = drop.delay + Math.sqrt((2 * drop.dropHeight) / DROP_GRAVITY);
      room.dropLandAt.set(drop.id, now + fallSec * 1000);
    }
    return created;
  }

  function pickBotName(room: Room): string {
    const taken = new Set([...room.peers.values()].map((p) => p.name.toLowerCase()));
    for (let i = 0; i < BOT_NAMES.length; i++) {
      const candidate = BOT_NAMES[(room.botNameIndex + i) % BOT_NAMES.length];
      if (!taken.has(candidate.toLowerCase())) {
        room.botNameIndex = (room.botNameIndex + i + 1) % BOT_NAMES.length;
        return candidate;
      }
    }
    const fallback = BOT_NAMES[room.botNameIndex++ % BOT_NAMES.length];
    return `${fallback} (Bot)`;
  }

  function spawnBot(room: Room) {
    if (!bots || room.peers.size === 0 || room.bot) return;
    const bot = new BotAgent(`bot-${randomUUID()}`, pickBotName(room));
    room.bot = bot;
    room.botLastTick = Date.now();
    room.botLastPoseJson = '';
    room.botLastPoseAt = 0;

    sendToAll(room, { op: 'peer-joined', player: toPlayer(bot) });
    sendBotPose(room, true);

    const drops = spawnArrivalCoins(room);
    if (drops.length > 0) sendToAll(room, { op: 'coins-dropped', coins: drops });

    room.botLoop = setInterval(() => tickBot(room), botTickMs);
    room.botLoop.unref();
  }

  function despawnBot(room: Room) {
    clearInterval(room.botLoop);
    room.botLoop = undefined;
    const bot = room.bot;
    if (!bot) return;
    room.bot = null;
    if (room.peers.size === 0) return;

    const over = isRoomOver(room);
    room.coins.giveBack(bot.peerId, over);
    room.drops.giveBack(bot.peerId, over);
    sendToAll(room, { op: 'peer-left', peerId: bot.peerId });
  }

  function sendBotPose(room: Room, force = false) {
    const bot = room.bot;
    if (!bot) return;
    const pose = bot.pose;
    const json = JSON.stringify(pose);
    const now = Date.now();
    if (!force && json === room.botLastPoseJson && now - room.botLastPoseAt < BOT_KEEPALIVE_MS) return;
    room.botLastPoseJson = json;
    room.botLastPoseAt = now;
    sendToAll(room, { op: 'message', senderId: bot.peerId, data: pose });
  }

  function tickBot(room: Room) {
    const bot = room.bot;
    if (!bot || room.peers.size === 0) return;
    const now = Date.now();
    const dt = Math.min(0.15, Math.max(0.01, (now - room.botLastTick) / 1000));
    room.botLastTick = now;

    const targets: BotCoinTarget[] = [];
    for (let coin = 0; coin < room.coins.coinCount; coin++) {
      if (room.coins.isTaken(coin)) continue;
      const [x, y, z] = COIN_PLACES[coin];
      targets.push({ kind: 'static', id: coin, x, y, z });
    }
    for (const drop of room.drops.uncollected) {
      const landAt = room.dropLandAt.get(drop.id) ?? 0;
      targets.push({ kind: 'drop', id: drop.id, x: drop.x, y: drop.y, z: drop.z, airborne: now < landAt });
    }

    const touched = bot.step(dt, targets);
    sendBotPose(room);

    for (const hit of touched) {
      if (hit.kind === 'static') takeCoinFor(bot.peerId, room, hit.id);
      else takeDropFor(bot.peerId, room, hit.id);
    }
  }

  function scheduleRoundResetIfOver(room: Room) {
    if (!isRoomOver(room) || room.newRoundTimer) return;
    room.newRoundTimer = setTimeout(() => {
      room.newRoundTimer = undefined;
      if (room.peers.size === 0) return;
      room.coins.restart();
      room.drops.restart();
      room.dropLandAt.clear();
      sendToAll(room, { op: 'new-round' });

      const pending = room.pendingArrivalDrops;
      room.pendingArrivalDrops = 0;
      for (let i = 0; i < pending; i++) {
        const drops = spawnArrivalCoins(room);
        if (drops.length > 0) sendToAll(room, { op: 'coins-dropped', coins: drops });
      }
    }, newRoundMs);
  }

  function createRoom(client: Client, name: unknown, requestedCoins: unknown) {
    if (rooms.size >= maxRooms) return fail(client, 'The game server is full. Please try again later.', 'server-full');
    const coinCount = normalizeCoinCount(requestedCoins);
    const room: Room = {
      code: newRoomCode(),
      peers: new Map(),
      coins: new CoinRound(coinCount),
      drops: new CoinDrops(),
      dropLandAt: new Map(),
      pendingArrivalDrops: 0,
      box: null,
      bot: null,
      botSchedule: null as unknown as BotSchedule,
      botLastTick: 0,
      botLastPoseJson: '',
      botLastPoseAt: 0,
      botNameIndex: randomInt(BOT_NAMES.length),
    };
    room.botSchedule = new BotSchedule(
      {
        onSpawn: () => spawnBot(room),
        onDespawn: () => despawnBot(room),
      },
      botScheduleConfig
    );
    rooms.set(room.code, room);
    enterRoom(client, room, name);
    const drops = spawnArrivalCoins(room);
    send(client, { op: 'created', code: room.code, self: toPlayer(client), coinCount, drops });
    if (bots) room.botSchedule.setRealPlayerCount(room.peers.size);
  }

  function joinRoom(client: Client, requestedCode: unknown, name: unknown) {
    const code = normalizeRoomCode(requestedCode);
    const room = rooms.get(code);
    if (!room) return fail(client, `No room with code ${code || '(empty)'}.`, 'no-room');
    if (room.peers.size >= maxPeersPerRoom) return fail(client, `This room is full (${maxPeersPerRoom} players).`, 'room-full');
    const others = [...room.peers.values()].map(toPlayer);
    if (room.bot) others.push(toPlayer(room.bot));
    enterRoom(client, room, name);
    const self = toPlayer(client);

    const newDrops = spawnArrivalCoins(room);
    const freshIds = new Set(newDrops.map(({ id }) => id));
    const { coinCount, taken } = room.coins;
    send(client, {
      op: 'joined',
      code,
      self,
      others,
      coinCount,
      coins: taken,
      drops: room.drops.snapshotForJoiner(freshIds),
      takenDrops: room.drops.taken,
      box: room.box,
    });
    if (room.bot) send(client, { op: 'message', senderId: room.bot.peerId, data: room.bot.pose });

    sendToOthers(client, room, { op: 'peer-joined', player: self });
    if (newDrops.length > 0) sendToOthers(client, room, { op: 'coins-dropped', coins: newDrops });
    if (bots) room.botSchedule.setRealPlayerCount(room.peers.size);
  }

  /** With the name asked for, or else a number; a name already there gets the number too. */
  function enterRoom(client: Client, room: Room, requestedName: unknown) {
    const others = [...room.peers.values()];
    client.number = 1;
    while (others.some(({ number }) => number === client.number)) client.number++;
    const name = normalizeName(requestedName) || `Player ${client.number}`;
    const usedNames = others.map((other) => other.name.toLowerCase());
    if (room.bot) usedNames.push(room.bot.name.toLowerCase());
    const isUsed = usedNames.includes(name.toLowerCase());
    client.name = isUsed ? `${name} (${client.number})` : name;
    client.room = room;
    room.peers.set(client.peerId, client);
  }

  function destroyRoom(room: Room) {
    clearTimeout(room.newRoundTimer);
    room.newRoundTimer = undefined;
    clearInterval(room.botLoop);
    room.botLoop = undefined;
    room.bot = null;
    room.botSchedule.stop();
    rooms.delete(room.code);
  }

  function leaveRoom(client: Client) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    room.peers.delete(client.peerId);
    if (room.peers.size === 0) {
      destroyRoom(room);
      return;
    }
    const over = isRoomOver(room);
    room.coins.giveBack(client.peerId, over);
    room.drops.giveBack(client.peerId, over);
    sendToAll(room, { op: 'peer-left', peerId: client.peerId });
    if (bots) room.botSchedule.setRealPlayerCount(room.peers.size);
  }

  function takeCoinFor(peerId: string, room: Room, coin: unknown) {
    if (typeof coin !== 'number' || !room.coins.take(coin, peerId)) return;
    sendToAll(room, { op: 'coin-taken', coin, peerId });
    scheduleRoundResetIfOver(room);
  }

  function takeDropFor(peerId: string, room: Room, dropId: unknown) {
    if (typeof dropId !== 'number' || !room.drops.take(dropId, peerId)) return;
    sendToAll(room, { op: 'drop-taken', id: dropId, peerId });
    scheduleRoundResetIfOver(room);
  }

  function chooseBox(room: Room, coinId: unknown) {
    const isId = typeof coinId === 'number' && Number.isInteger(coinId) && coinId > 0 && coinId <= MAX_COIN_ID;
    if (coinId !== null && !isId) return;
    room.box = coinId;
    sendToAll(room, { op: 'box', coinId });
  }

  function handleMessage(client: Client, raw: RawData) {
    let request: Record<string, unknown> | null;
    try {
      request = JSON.parse(raw.toString());
    } catch {
      return fail(client, 'Messages must be JSON.');
    }
    if (client.room) {
      if (request?.op === 'send') {
        sendToOthers(client, client.room, { op: 'message', senderId: client.peerId, data: request.data });
      } else if (request?.op === 'take-coin') {
        takeCoinFor(client.peerId, client.room, request.coin);
      } else if (request?.op === 'take-drop') {
        takeDropFor(client.peerId, client.room, request.id);
      } else if (request?.op === 'choose-box') {
        chooseBox(client.room, request.coinId);
      } else {
        fail(client, 'Unknown request.');
      }
    } else if (request?.op === 'create') {
      createRoom(client, request.name, request.coinCount);
    } else if (request?.op === 'join') {
      joinRoom(client, request.code, request.name);
    } else {
      fail(client, 'Create or join a room first.');
    }
  }

  function isTooFast(client: Client): boolean {
    const now = Date.now();
    if (now - client.windowStart >= 1000) {
      client.windowStart = now;
      client.messageCount = 0;
    }
    return ++client.messageCount > messagesPerSecond;
  }

  sockets.on('connection', (socket: WebSocket) => {
    const client: Client = {
      socket,
      peerId: randomUUID(),
      number: 0,
      name: '',
      room: null,
      isAlive: true,
      windowStart: Date.now(),
      messageCount: 0,
    };
    clients.add(client);
    socket.on('pong', () => (client.isAlive = true));
    socket.on('error', () => {}); // 'close' follows and cleans up.
    socket.on('close', () => {
      clients.delete(client);
      leaveRoom(client);
    });
    socket.on('message', (raw, isBinary) => {
      if (isBinary) socket.close(1003, 'Text messages only');
      else if (isTooFast(client)) socket.close(1008, 'Too many messages');
      else handleMessage(client, raw);
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.socket.terminate();
        continue;
      }
      client.isAlive = false;
      client.socket.ping();
    }
  }, heartbeatMs);
  heartbeat.unref();

  return {
    /**
     * Serves the relay on an HTTP server. WebSockets to other paths are left to others (Vite has its own), or refused
     * when the relay is the `exclusive` user of the server's WebSockets.
     */
    attach(server: EventEmitter, { exclusive = false } = {}) {
      server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        if (request.url?.split('?')[0] !== RELAY_PATH) {
          if (exclusive) socket.destroy();
          return;
        }
        sockets.handleUpgrade(request, socket, head, (ws) => sockets.emit('connection', ws, request));
      });
    },
    roomCount: () => rooms.size,
    close() {
      clearInterval(heartbeat);
      for (const room of [...rooms.values()]) destroyRoom(room);
      for (const client of clients) client.socket.terminate();
      sockets.close();
    },
  };
}
