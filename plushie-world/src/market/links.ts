import { getFromApi } from './api.ts';
import { wait } from './wait.ts';

/** One of a coin's pages, as plushie-api sends it. */
export interface Link {
  label: string;
  url: string;
}

const RETRY_MS = 15_000;

/** A coin's pages; waits as long as plushie-api does not answer, or until `signal` says to stop (then null). */
export async function loadLinks(coinId: number, signal: AbortSignal): Promise<Link[] | null> {
  while (!signal.aborted) {
    const answer = await getFromApi(`/links/${coinId}`);
    if (Array.isArray(answer)) return parseLinks(answer);
    await wait(RETRY_MS, signal);
  }
  return null;
}

/** Only the valid links: a click opens them, so nothing but web addresses. */
export function parseLinks(values: unknown[]): Link[] {
  return values
    .map((value) => value as Partial<Link> | null)
    .filter((link): link is Link => typeof link?.label === 'string' && isWebAddress(link.url))
    .map(({ label, url }) => ({ label, url }));
}

function isWebAddress(url: unknown): boolean {
  return typeof url === 'string' && URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol);
}
