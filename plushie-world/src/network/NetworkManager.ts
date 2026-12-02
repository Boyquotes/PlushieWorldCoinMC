import { RELAY_PATH, normalizeRoomCode, type RelayReply, type RelayRequest } from '../../shared/protocol.ts';
import { parsePose, type Pose } from './pose.ts';

const CONNECT_TIMEOUT_MS = 10_000;

export interface NetworkEvents {
  onPeerJoined(peerId: string): void;
  onPeerLeft(peerId: string): void;
  onPose(peerId: string, pose: Pose): void;
  onConnectionLost(): void;
}

type RoomReply = Extract<RelayReply, { op: 'created' | 'joined' }>;

/** One room on the WebSocket relay (server/relay.ts): who is in it, and each player's pose. */
export class NetworkManager {
  /** The other players in the room. */
  readonly peers = new Set<string>();
  /** The code the other players join with. */
  roomCode = '';

  private readonly relayUrl: string;
  private socket: WebSocket | null = null;
  private events: NetworkEvents | null = null;

  constructor(relayUrl = defaultRelayUrl()) {
    this.relayUrl = relayUrl;
  }

  setEvents(events: NetworkEvents) {
    this.events = events;
  }

  createRoom(): Promise<void> {
    return this.enterRoom({ op: 'create' });
  }

  joinRoom(code: string): Promise<void> {
    return this.enterRoom({ op: 'join', code: normalizeRoomCode(code) });
  }

  sendPose(pose: Pose) {
    this.request({ op: 'send', data: pose });
  }

  close() {
    const socket = this.socket;
    this.socket = null;
    this.peers.clear();
    socket?.close();
  }

  /** Rejects with a message to show the player. */
  private async enterRoom(request: RelayRequest): Promise<void> {
    this.close();
    const reply = await this.connect(request);
    this.roomCode = reply.code;
    if (reply.op === 'joined') for (const peerId of reply.peers) this.peers.add(peerId);
  }

  private connect(request: RelayRequest): Promise<RoomReply> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(this.relayUrl);
      let entered = false;
      const fail = (message: string) => {
        clearTimeout(timer);
        socket.close();
        reject(new Error(message));
      };
      const timer = setTimeout(() => fail('The game server did not answer.'), CONNECT_TIMEOUT_MS);

      socket.onopen = () => socket.send(JSON.stringify(request));
      socket.onclose = () => {
        if (entered) this.handleClose(socket);
        else fail('Could not reach the game server.');
      };
      socket.onmessage = (event) => {
        const reply = JSON.parse(String(event.data)) as RelayReply;
        if (entered) {
          if (socket === this.socket) this.handleReply(reply);
        } else if (reply.op === 'created' || reply.op === 'joined') {
          entered = true;
          clearTimeout(timer);
          this.socket = socket;
          resolve(reply);
        } else if (reply.op === 'error') {
          fail(reply.message);
        }
      };
    });
  }

  private request(request: RelayRequest) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(request));
  }

  private handleReply(reply: RelayReply) {
    switch (reply.op) {
      case 'peer-joined':
        this.peers.add(reply.peerId);
        this.events?.onPeerJoined(reply.peerId);
        break;
      case 'peer-left':
        this.peers.delete(reply.peerId);
        this.events?.onPeerLeft(reply.peerId);
        break;
      case 'message': {
        const pose = parsePose(reply.data);
        if (pose) this.events?.onPose(reply.senderId, pose);
        break;
      }
    }
  }

  private handleClose(socket: WebSocket) {
    if (socket !== this.socket) return;
    this.close();
    this.events?.onConnectionLost();
  }
}

/** The relay on the game's own origin. */
function defaultRelayUrl(): string {
  const { protocol, host } = window.location;
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}${RELAY_PATH}`;
}
