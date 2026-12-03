import { followApi } from './follow.ts';

export const LIQUIDATION_PERIODS = ['1h', '4h', '24h'] as const;
export const LIQUIDATION_GROUPS = ['total', 'cex', 'dex'] as const;

export type LiquidationPeriod = (typeof LIQUIDATION_PERIODS)[number];
/** What was liquidated over a time that ends now, in US dollars. */
export interface Liquidated {
  long: number;
  short: number;
}
export interface LiquidationGroup {
  /** The one that liquidated the most over 24 hours first. */
  exchanges: string[];
  periods: Record<LiquidationPeriod, Liquidated>;
}
export type Liquidations = Record<(typeof LIQUIDATION_GROUPS)[number], LiquidationGroup>;

/** Calls `onLiquidations` with them, then each time they are asked again. */
export function followLiquidations(onLiquidations: (liquidations: Liquidations) => void) {
  followApi('/liquidations', parseLiquidations, onLiquidations);
}

/** Null if they are not valid. */
export function parseLiquidations(value: unknown): Liquidations | null {
  if (!value || typeof value !== 'object') return null;
  const received = value as Liquidations;
  return LIQUIDATION_GROUPS.every((group) => isGroup(received[group])) ? received : null;
}

function isGroup(group: LiquidationGroup | undefined): boolean {
  const { exchanges, periods } = group ?? {};
  if (!Array.isArray(exchanges) || !exchanges.every((name) => typeof name === 'string')) return false;
  return LIQUIDATION_PERIODS.every((period) => Number.isFinite(periods?.[period]?.long) && Number.isFinite(periods?.[period]?.short));
}
