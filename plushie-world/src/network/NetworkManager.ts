import { DEFAULT_COIN_COUNT } from '../../shared/CoinRound.ts';
import {
  RELAY_PATH,
  normalizeRoomCode,
  type RelayReply,
  type RelayRequest,
  type RoomPlayer,
} from '../../shared/protocol.ts';
import { parsePose, type Pose } from './pose.ts';

const CONNECT_TIMEOUT_MS = 10_000;

export interface NetworkEvents {
  onPeerJoined(player: RoomPlayer): void;
  onPeerLeft(peerId: string): void;
  onPose(peerId: string, pose: Pose): void;
  onCoinTaken(coin: number, peerId: string): void;
  onNewRound(): void;
  onBox(symbol: string | null): void;
  onConnectionLost(): void;
}

type RoomReply = Extract<RelayReply, { op: 'created' | 'joined' }>;

/** One room on the WebSocket relay (server/relay.ts): who is in it, each player's pose, and the coins taken. */
export class NetworkManager {
  /** This player, and the others, as they were when this player entered. */
  self: RoomPlayer = { peerId: '', name: '' };
  others: readonly RoomPlayer[] = [];
  /** How many coins the room plays with, those already taken then, and their owners. */
  coinCount = DEFAULT_COIN_COUNT;
  coins: readonly [coin: number, peerId: string][] = [];
  /** The coin whose box was in the circle then. */
  box: string | null = null;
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

  /** An empty name: the relay gives one. */
  createRoom(name: string, coinCount: number): Promise<void> {
    return this.enterRoom({ op: 'create', name, coinCount });
  }

  joinRoom(code: string, name: string): Promise<void> {
    return this.enterRoom({ op: 'join', code: normalizeRoomCode(code), name });
  }

  sendPose(pose: Pose) {
    this.request({ op: 'send', data: pose });
  }

  /** The relay says who gets it (`onCoinTaken`): the first to ask. */
  takeCoin(coin: number) {
    this.request({ op: 'take-coin', coin });
  }

  /** The box to have in the circle, for all (`onBox`); null: none. */
  chooseBox(symbol: string | null) {
    this.request({ op: 'choose-box', symbol });
  }

  close() {
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  /** Rejects with a message to show the player. */
  private async enterRoom(request: RelayRequest): Promise<void> {
    this.close();
    const reply = await this.connect(request);
    this.roomCode = reply.code;
    this.self = reply.self;
    this.coinCount = reply.coinCount;
    this.others = reply.op === 'joined' ? reply.others : [];
    this.coins = reply.op === 'joined' ? reply.coins : [];
    this.box = reply.op === 'joined' ? reply.box : null;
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
        this.events?.onPeerJoined(reply.player);
        break;
      case 'peer-left':
        this.events?.onPeerLeft(reply.peerId);
        break;
      case 'coin-taken':
        this.events?.onCoinTaken(reply.coin, reply.peerId);
        break;
      case 'new-round':
        this.events?.onNewRound();
        break;
      case 'box':
        this.events?.onBox(reply.symbol);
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
