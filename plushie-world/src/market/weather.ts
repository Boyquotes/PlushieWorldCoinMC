import { followApi } from './follow.ts';

export const WEATHERS = ['gray', 'cloudy', 'sunny'] as const;
export type Weather = (typeof WEATHERS)[number];

/** The whole crypto market's change over 24 hours, in percent: gray below the first, sunny above the second. */
export const GRAY_BELOW = 0;
export const SUNNY_ABOVE = 1.5;

/** Calls `onWeather` with the market's weather and its change (null if the weather was chosen), then each time it is asked again. `?weather=gray` (or another) in the page's address chooses one, to see it. */
export function followWeather(onWeather: (weather: Weather, change: number | null) => void) {
  const chosen = WEATHERS.find((weather) => weather === new URLSearchParams(location.search).get('weather'));
  if (chosen) onWeather(chosen, null);
  else followApi('/market', parseMarketChange, (change) => onWeather(weatherOf(change), change));
}

/** The change in a market received, or null if it is not a valid one. */
export function parseMarketChange(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const { change24h } = value as { change24h?: unknown };
  return typeof change24h === 'number' && Number.isFinite(change24h) ? change24h : null;
}

export function weatherOf(change: number): Weather {
  if (change < GRAY_BELOW) return 'gray';
  return change > SUNNY_ABOVE ? 'sunny' : 'cloudy';
}
