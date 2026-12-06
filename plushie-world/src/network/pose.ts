import { GAITS, type Gait } from '../player/gait.ts';

/** Where a player is and what they are doing, as sent to the others. */
export interface Pose {
  x: number;
  /** Height of the feet. */
  y: number;
  z: number;
  yaw: number;
  gait: Gait;
  /** How many times they jumped: one more is heard as a jump. */
  jumps: number;
  /** False only if the player turned their flashlight off at night. */
  flashlight?: boolean;
}

/** A pose received from another player, or null if it is not a valid one. */
export function parsePose(value: unknown): Pose | null {
  if (!value || typeof value !== 'object') return null;
  const { x, y, z, yaw, gait, jumps, flashlight } = value as Pose;
  if (![x, y, z, yaw, jumps].every(Number.isFinite) || !GAITS.includes(gait)) return null;
  const parsed: Pose = { x, y, z, yaw, gait, jumps };
  if (typeof flashlight === 'boolean') parsed.flashlight = flashlight;
  return parsed;
}

/** To the centimeter (and centiradian): a third of the bytes of the full number. */
export function roundPose(pose: Pose): Pose {
  const round = (value: number) => Math.round(value * 100) / 100;
  return { ...pose, x: round(pose.x), y: round(pose.y), z: round(pose.z), yaw: round(pose.yaw) };
}
