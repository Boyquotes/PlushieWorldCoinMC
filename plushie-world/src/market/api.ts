import { API_PATH } from '../../shared/api.ts';

/** What plushie-api answers, or null if it does not. */
export async function getFromApi(path: string): Promise<unknown> {
  try {
    const response = await fetch(`${apiUrl()}${path}`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** plushie-api, behind the game's own address (shared/api.ts), unless VITE_API_URL says elsewhere. */
export function apiUrl(): string {
  return import.meta.env.VITE_API_URL ?? API_PATH;
}
