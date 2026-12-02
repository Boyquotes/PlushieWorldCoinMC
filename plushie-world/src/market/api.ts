const API_PORT = 3090;

/** What plushie-api answers, or null if it does not. */
export async function getFromApi(path: string): Promise<unknown> {
  try {
    const response = await fetch(`${apiUrl()}${path}`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** plushie-api on the game's own machine, unless VITE_API_URL says elsewhere. */
export function apiUrl(): string {
  const { protocol, hostname } = window.location;
  return import.meta.env.VITE_API_URL ?? `${protocol}//${hostname}:${API_PORT}`;
}
