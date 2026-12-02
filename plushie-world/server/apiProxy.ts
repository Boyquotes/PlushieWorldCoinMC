// Gives plushie-api's answers at the game's own address, so that players need no other one.
import type { ServerResponse } from 'node:http';
import { API_PATH } from '../shared/api.ts';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:3090';
const TIMEOUT_MS = 15_000;

export function isApiRequest(url: string): boolean {
  return url.startsWith(`${API_PATH}/`);
}

/** plushie-api only has things to read. */
export async function answerFromApi(url: string, response: ServerResponse) {
  try {
    const { pathname, search } = new URL(url, 'http://game');
    const path = pathname.slice(API_PATH.length) + search;
    const answer = await fetch(new URL(`${API_URL}${path}`), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const contentType = answer.headers.get('Content-Type') ?? 'text/plain';
    const body = Buffer.from(await answer.arrayBuffer());
    response.writeHead(answer.status, { 'Content-Type': contentType, 'Cache-Control': 'no-store' }).end(body);
  } catch {
    response.writeHead(502, { 'Content-Type': 'text/plain' }).end('The API does not answer.');
  }
}
