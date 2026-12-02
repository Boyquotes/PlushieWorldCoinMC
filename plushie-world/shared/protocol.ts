// What the game (src/) and the relay (server/) both need to know about each other.

export const RELAY_PATH = '/relay';

/** No 0/O or 1/I/L, so codes survive being read aloud or typed from a screenshot. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

/** What a browser asks the relay. */
export type RelayRequest =
  | { op: 'create' }
  | { op: 'join'; code: string }
  | { op: 'send'; data: unknown };

/** What the relay tells a browser. */
export type RelayReply =
  | { op: 'created'; code: string; peerId: string }
  | { op: 'joined'; code: string; peerId: string; peers: string[] }
  | { op: 'peer-joined'; peerId: string }
  | { op: 'peer-left'; peerId: string }
  | { op: 'message'; senderId: string; data: unknown }
  | { op: 'error'; message: string };

/** Room codes as players type them: case, spaces, and hyphens do not matter. */
export function normalizeRoomCode(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
}
