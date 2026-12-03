import { getFromApi } from './api.ts';

const POLL_MS = 5 * 60_000;
const RETRY_MS = 15_000;

/** Calls `onValue` with what plushie-api answers, read by `parse` (null: not valid), then each time it is asked again. */
export function followApi<T>(
  path: string,
  parse: (value: unknown) => T | null,
  onValue: (value: T) => void,
  pollMs = POLL_MS
) {
  const poll = async () => {
    const value = document.hidden ? null : parse(await getFromApi(path));
    if (value !== null) onValue(value);
    setTimeout(() => void poll(), value === null ? RETRY_MS : pollMs);
  };
  void poll();
}
