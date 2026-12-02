import { getFromApi } from './api.ts';

export interface ChartPoint {
  /** Milliseconds since 1970. */
  time: number;
  usd: number;
}

/** The charts there are, as plushie-api says. */
export interface ChartList {
  coinIds: number[];
  periods: string[];
}

const RETRY_MS = 15_000;

/** Waits as long as plushie-api does not answer. */
export async function loadChartList(): Promise<ChartList> {
  for (;;) {
    const list = (await getFromApi('/charts')) as Partial<ChartList> | null;
    if (Array.isArray(list?.coinIds) && Array.isArray(list.periods)) {
      const periods = list.periods.filter((period) => typeof period === 'string');
      return { coinIds: list.coinIds.filter(Number.isInteger), periods };
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
}

/** A coin's prices over a period, the oldest first; null if plushie-api does not give them. */
export async function loadChart(coinId: number, period: string): Promise<ChartPoint[] | null> {
  return parseChart(await getFromApi(`/charts/${coinId}/${encodeURIComponent(period)}`));
}

/** A chart received, or null if it is not one: two valid points at least. */
export function parseChart(value: unknown): ChartPoint[] | null {
  const points = (value as { points?: unknown } | null)?.points;
  if (!Array.isArray(points)) return null;
  const valid = points
    .map((point) => point as Partial<ChartPoint> | null)
    .filter((point): point is ChartPoint => Number.isFinite(point?.time) && Number.isFinite(point?.usd))
    .map(({ time, usd }) => ({ time, usd }));
  return valid.length >= 2 ? valid : null;
}
