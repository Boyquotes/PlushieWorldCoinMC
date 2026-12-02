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
}

/** A pose received from another player, or null if it is not a valid one. */
export function parsePose(value: unknown): Pose | null {
  if (!value || typeof value !== 'object') return null;
  const { x, y, z, yaw, gait, jumps } = value as Pose;
  if (![x, y, z, yaw, jumps].every(Number.isFinite) || !GAITS.includes(gait)) return null;
  return { x, y, z, yaw, gait, jumps };
}

/** To the centimeter (and centiradian): a third of the bytes of the full number. */
export function roundPose(pose: Pose): Pose {
  const round = (value: number) => Math.round(value * 100) / 100;
  return { ...pose, x: round(pose.x), y: round(pose.y), z: round(pose.z), yaw: round(pose.yaw) };
}
