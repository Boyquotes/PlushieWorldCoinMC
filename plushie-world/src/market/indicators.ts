import { followApi } from './follow.ts';

const UNITS = ['usd', 'percent', 'index', 'count'] as const;

/** A figure of the whole market, as plushie-api sends it. */
export interface Indicator {
  id: string;
  name: string;
  unit: (typeof UNITS)[number];
  value: number;
  /** Over 24 hours: in percent of the value, or in points for a value in percent. */
  change24h: number | null;
  /** Over the last hour, in percent of the value: TOTAL, TOTAL2, and TOTAL3 only. */
  change1h: number | null;
  /** What was traded over 24 hours, in US dollars, beside a value that is something else. */
  volume24h: number | null;
  note: string | null;
  /** Its last 30 days, the oldest first, and the value of now; empty without a history. */
  points: { time: number; value: number }[];
}

/** Calls `onIndicators` with those available, then each time they are asked again. */
export function followIndicators(onIndicators: (indicators: Indicator[]) => void) {
  followApi('/indicators', parseIndicators, onIndicators);
}

/** The valid ones of those received; null if there are none. */
export function parseIndicators(value: unknown): Indicator[] | null {
  if (!Array.isArray(value)) return null;
  const indicators = value.map(parseIndicator).filter((indicator) => indicator !== null);
  return indicators.length > 0 ? indicators : null;
}

/** The totals whose last hour makes the plushies' horns glow. */
const HOUR_TOTALS = ['total', 'total2', 'total3'];

/** The average of how TOTAL, TOTAL2, and TOTAL3 changed over the last hour, in percent; null if none of them says. */
export function totalsHourChange(indicators: readonly Indicator[]): number | null {
  const changes = indicators
    .filter(({ id }) => HOUR_TOTALS.includes(id))
    .map(({ change1h }) => change1h)
    .filter((change) => change !== null);
  return changes.length > 0 ? changes.reduce((sum, change) => sum + change, 0) / changes.length : null;
}

function parseIndicator(value: unknown): Indicator | null {
  if (!value || typeof value !== 'object') return null;
  const { id, name, unit, value: figure, change24h, change1h, volume24h, note, points } = value as Indicator;
  const valid = typeof id === 'string' && typeof name === 'string' && UNITS.includes(unit) && Number.isFinite(figure);
  if (!valid) return null;
  return {
    id,
    name,
    unit,
    value: figure,
    change24h: numberOrNull(change24h),
    change1h: numberOrNull(change1h),
    volume24h: numberOrNull(volume24h),
    note: typeof note === 'string' ? note : null,
    points: Array.isArray(points) ? points.filter((point) => Number.isFinite(point?.time) && Number.isFinite(point?.value)) : [],
  };
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
