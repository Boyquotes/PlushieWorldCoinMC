import { getFromApi } from './api.ts';

/** One of a coin's pages, as plushie-api sends it. */
export interface Link {
  label: string;
  url: string;
}

const RETRY_MS = 15_000;

/** A coin's pages; waits as long as plushie-api does not answer. */
export async function loadLinks(symbol: string): Promise<Link[]> {
  for (;;) {
    const answer = await getFromApi(`/links/${symbol}`);
    if (Array.isArray(answer)) return parseLinks(answer);
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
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
