// WebSocket relay: rooms with short codes. It forwards each player's messages to the others in the room and stamps
// them with the sender's id, so nobody can speak for someone else. It also runs what must be the same for all:
// the coin hunt (when two players reach a coin together, someone must say who was first), and the box in the circle.
// A room lasts until its last player leaves.
import { randomInt, randomUUID } from 'node:crypto';
import type { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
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
}

interface Room {
  code: string;
  peers: Map<string, Client>;
  coins: CoinRound;
  /** The coin whose box is in the circle. */
  box: number | null;
  newRoundTimer?: NodeJS.Timeout;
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

function toPlayer({ peerId, name }: Client): RoomPlayer {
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

  function newRoomCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
  }

  function createRoom(client: Client, name: unknown, requestedCoins: unknown) {
    if (rooms.size >= maxRooms) return fail(client, 'The game server is full. Please try again later.', 'server-full');
    const coinCount = normalizeCoinCount(requestedCoins);
    const room: Room = { code: newRoomCode(), peers: new Map(), coins: new CoinRound(coinCount), box: null };
    rooms.set(room.code, room);
    enterRoom(client, room, name);
    send(client, { op: 'created', code: room.code, self: toPlayer(client), coinCount });
  }

  function joinRoom(client: Client, requestedCode: unknown, name: unknown) {
    const code = normalizeRoomCode(requestedCode);
    const room = rooms.get(code);
    if (!room) return fail(client, `No room with code ${code || '(empty)'}.`, 'no-room');
    if (room.peers.size >= maxPeersPerRoom) return fail(client, `This room is full (${maxPeersPerRoom} players).`, 'room-full');
    const others = [...room.peers.values()].map(toPlayer);
    enterRoom(client, room, name);
    const self = toPlayer(client);
    const { coinCount, taken } = room.coins;
    send(client, { op: 'joined', code, self, others, coinCount, coins: taken, box: room.box });
    sendToOthers(client, room, { op: 'peer-joined', player: self });
  }

  /** With the name asked for, or else a number; a name already there gets the number too. */
  function enterRoom(client: Client, room: Room, requestedName: unknown) {
    const others = [...room.peers.values()];
    client.number = 1;
    while (others.some(({ number }) => number === client.number)) client.number++;
    const name = normalizeName(requestedName) || `Player ${client.number}`;
    const isUsed = others.some((other) => other.name.toLowerCase() === name.toLowerCase());
    client.name = isUsed ? `${name} (${client.number})` : name;
    client.room = room;
    room.peers.set(client.peerId, client);
  }

  function leaveRoom(client: Client) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    room.peers.delete(client.peerId);
    if (room.peers.size === 0) {
      clearTimeout(room.newRoundTimer);
      rooms.delete(room.code);
      return;
    }
    room.coins.giveBack(client.peerId);
    sendToAll(room, { op: 'peer-left', peerId: client.peerId });
  }

  function takeCoin(client: Client, room: Room, coin: unknown) {
    if (typeof coin !== 'number' || !room.coins.take(coin, client.peerId)) return;
    sendToAll(room, { op: 'coin-taken', coin, peerId: client.peerId });
    if (!room.coins.isOver) return;
    room.newRoundTimer = setTimeout(() => {
      room.coins.restart();
      sendToAll(room, { op: 'new-round' });
    }, newRoundMs);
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
        takeCoin(client, client.room, request.coin);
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
      for (const room of rooms.values()) clearTimeout(room.newRoundTimer);
      for (const client of clients) client.socket.terminate();
      sockets.close();
    },
  };
}
