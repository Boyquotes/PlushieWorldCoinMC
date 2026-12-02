// WebSocket relay: rooms with short codes. It does not run the game. It forwards each player's messages to the
// others in the room and stamps them with the sender's id, so nobody can speak for someone else.
// A room lasts until its last player leaves.
import { randomInt, randomUUID } from 'node:crypto';
import type { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import {
  RELAY_PATH,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  normalizeRoomCode,
  type RelayReply,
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
}

interface Room {
  code: string;
  peers: Map<string, Client>;
}

interface Client {
  socket: WebSocket;
  peerId: string;
  room: Room | null;
  isAlive: boolean;
  /** Messages received since `windowStart`, for the rate limit. */
  windowStart: number;
  messageCount: number;
}

/** A player further behind than this is dropped: the server would otherwise buffer for them without limit. */
const MAX_BUFFERED_BYTES = 1024 * 1024;

export function createRelay(options: RelayOptions = {}) {
  const {
    maxPeersPerRoom = 8,
    maxRooms = 1000,
    maxPayload = 4 * 1024,
    messagesPerSecond = 60,
    heartbeatMs = 25_000,
  } = options;
  const sockets = new WebSocketServer({ noServer: true, maxPayload, perMessageDeflate: false });
  const rooms = new Map<string, Room>();
  const clients = new Set<Client>();

  function send(client: Client, reply: RelayReply) {
    if (client.socket.readyState !== client.socket.OPEN) return;
    if (client.socket.bufferedAmount > MAX_BUFFERED_BYTES) client.socket.terminate();
    else client.socket.send(JSON.stringify(reply));
  }

  function fail(client: Client, message: string) {
    send(client, { op: 'error', message });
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

  function createRoom(client: Client) {
    if (rooms.size >= maxRooms) return fail(client, 'The game server is full. Please try again later.');
    const room: Room = { code: newRoomCode(), peers: new Map([[client.peerId, client]]) };
    rooms.set(room.code, room);
    client.room = room;
    send(client, { op: 'created', code: room.code, peerId: client.peerId });
  }

  function joinRoom(client: Client, requestedCode: unknown) {
    const code = normalizeRoomCode(requestedCode);
    const room = rooms.get(code);
    if (!room) return fail(client, `No room with code ${code || '(empty)'}.`);
    if (room.peers.size >= maxPeersPerRoom) return fail(client, `This room is full (${maxPeersPerRoom} players).`);
    const peers = [...room.peers.keys()];
    room.peers.set(client.peerId, client);
    client.room = room;
    send(client, { op: 'joined', code, peerId: client.peerId, peers });
    sendToOthers(client, room, { op: 'peer-joined', peerId: client.peerId });
  }

  function leaveRoom(client: Client) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    room.peers.delete(client.peerId);
    if (room.peers.size === 0) rooms.delete(room.code);
    else sendToOthers(client, room, { op: 'peer-left', peerId: client.peerId });
  }

  function handleMessage(client: Client, raw: RawData) {
    let request: Record<string, unknown> | null;
    try {
      request = JSON.parse(raw.toString());
    } catch {
      return fail(client, 'Messages must be JSON.');
    }
    if (client.room) {
      if (request?.op !== 'send') return fail(client, 'Unknown request.');
      sendToOthers(client, client.room, { op: 'message', senderId: client.peerId, data: request.data });
    } else if (request?.op === 'create') {
      createRoom(client);
    } else if (request?.op === 'join') {
      joinRoom(client, request.code);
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
      for (const client of clients) client.socket.terminate();
      sockets.close();
    },
  };
}
