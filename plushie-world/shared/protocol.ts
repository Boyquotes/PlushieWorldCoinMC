// What the game (src/) and the relay (server/) both need to know about each other.
import type { DroppedCoin } from './CoinDrops.ts';

export const RELAY_PATH = '/relay';

/** No 0/O or 1/I/L, so codes survive being read aloud or typed from a screenshot. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export const MAX_NAME_LENGTH = 16;

/** A player of a room; no two of a room have the same name. */
export interface RoomPlayer {
  peerId: string;
  name: string;
}

/** What a browser asks the relay. */
export type RelayRequest =
  | { op: 'create'; name: string; coinCount: number }
  | { op: 'join'; code: string; name: string }
  | { op: 'send'; data: unknown }
  | { op: 'take-coin'; coin: number }
  | { op: 'take-drop'; id: number }
  /** The coin (its CoinMarketCap id) whose box to have in the circle; null: none. */
  | { op: 'choose-box'; coinId: number | null };

/** What the relay tells a browser. */
export type RelayReply =
  | { op: 'created'; code: string; self: RoomPlayer; coinCount: number; drops: DroppedCoin[] }
  | {
      op: 'joined';
      code: string;
      self: RoomPlayer;
      others: RoomPlayer[];
      coinCount: number;
      coins: [coin: number, peerId: string][];
      drops: DroppedCoin[];
      takenDrops: [id: number, peerId: string][];
      box: number | null;
    }
  | { op: 'peer-joined'; player: RoomPlayer }
  | { op: 'peer-left'; peerId: string }
  | { op: 'message'; senderId: string; data: unknown }
  | { op: 'coin-taken'; coin: number; peerId: string }
  | { op: 'coins-dropped'; coins: DroppedCoin[] }
  | { op: 'drop-taken'; id: number; peerId: string }
  | { op: 'new-round' }
  | { op: 'box'; coinId: number | null }
  | { op: 'error'; message: string; refusal?: Refusal };

/** Why one cannot enter a room. */
export type Refusal = 'server-full' | 'no-room' | 'room-full';

/** Room codes as players type them: case, spaces, and hyphens do not matter. */
export function normalizeRoomCode(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
}

/** A player's name on one short line, without invisible characters; empty if they chose none. */
export function normalizeName(value: unknown): string {
  if (typeof value !== 'string') return '';
  const line = value.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim();
  return [...line].slice(0, MAX_NAME_LENGTH).join('').trim();
}
