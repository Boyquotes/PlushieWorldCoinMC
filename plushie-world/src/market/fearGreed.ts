import { getFromApi } from './api.ts';

/** CoinMarketCap's Fear and Greed index, as plushie-api sends it. */
export interface FearGreed {
  /** From 0 (extreme fear) to 100 (extreme greed). */
  value: number;
  label: string;
}

const POLL_MS = 5 * 60_000;
const RETRY_MS = 15_000;

/** The index colors, from fear to greed, evenly apart. */
const COLORS: readonly (readonly [red: number, green: number, blue: number])[] = [
  [205, 70, 62],
  [228, 138, 80],
  [229, 205, 105],
  [152, 200, 96],
  [76, 168, 84],
];

/** Calls `onIndex` with the index, then each time it is asked again. */
export function followFearGreed(onIndex: (index: FearGreed) => void) {
  const poll = async () => {
    const index = document.hidden ? null : parseFearGreed(await getFromApi('/fear-and-greed'));
    if (index) onIndex(index);
    setTimeout(() => void poll(), index ? POLL_MS : RETRY_MS);
  };
  void poll();
}

/** An index received, or null if it is not a valid one. */
export function parseFearGreed(value: unknown): FearGreed | null {
  if (!value || typeof value !== 'object') return null;
  const { value: index, label } = value as FearGreed;
  if (!Number.isFinite(index) || index < 0 || index > 100 || typeof label !== 'string') return null;
  return { value: index, label };
}

/** From red (fear) through yellow to green (greed), as 0xrrggbb. */
export function fearGreedColor(value: number): number {
  const place = (Math.min(100, Math.max(0, value)) / 100) * (COLORS.length - 1);
  const first = Math.min(COLORS.length - 2, Math.floor(place));
  const [from, to] = [COLORS[first], COLORS[first + 1]];
  const [red, green, blue] = from.map((start, index) => Math.round(start + (to[index] - start) * (place - first)));
  return (red << 16) | (green << 8) | blue;
}
