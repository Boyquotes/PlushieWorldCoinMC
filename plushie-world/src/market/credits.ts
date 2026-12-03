import { followApi } from './follow.ts';

/** Asking costs no credit. */
const POLL_MS = 60_000;

/** The CoinMarketCap credits of the plan in use. */
export interface Credits {
  left: number;
  perMonth: number;
  /** When they start again, in milliseconds since 1970; null if it is not known. */
  resetAt: number | null;
}

/** Calls `onCredits` with them, then each time they are asked again. */
export function followCredits(onCredits: (credits: Credits) => void) {
  followApi('/status', parseCredits, onCredits, POLL_MS);
}

/** The credits in a status received, or null if it is not a valid one. */
export function parseCredits(value: unknown): Credits | null {
  const status = value as { creditsLeftThisMonth?: unknown; creditsResetAt?: unknown; plan?: { creditsPerMonth?: unknown } } | null;
  const left = status?.creditsLeftThisMonth;
  const perMonth = status?.plan?.creditsPerMonth;
  const valid = typeof left === 'number' && typeof perMonth === 'number' && Number.isFinite(left) && Number.isFinite(perMonth);
  if (!valid) return null;
  const resetAt = typeof status?.creditsResetAt === 'string' ? Date.parse(status.creditsResetAt) : NaN;
  return { left, perMonth, resetAt: Number.isFinite(resetAt) ? resetAt : null };
}
