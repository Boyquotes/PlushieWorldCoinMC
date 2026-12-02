// Production server: the built game (dist/), the multiplayer relay, and plushie-api's answers, on one port.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { answerFromApi, isApiRequest } from './apiProxy.ts';
import { createRelay } from './relay.ts';

const PORT = Number(process.env.PORT ?? 8090);
const HOST = process.env.HOST ?? '127.0.0.1';
const DIST = resolve(import.meta.dirname, '../dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** The file a URL asks for, or null if it is outside dist/ or does not exist. */
async function findFile(url: string): Promise<string | null> {
  try {
    const pathname = decodeURIComponent(url.split('?')[0]);
    const file = join(DIST, pathname === '/' ? 'index.html' : pathname);
    if (!file.startsWith(DIST + sep)) return null;
    return (await stat(file)).isFile() ? file : null;
  } catch {
    return null;
  }
}

const server = createServer(async (request, response) => {
  const url = request.url ?? '/';
  if (isApiRequest(url)) return answerFromApi(url, response);
  const file = await findFile(url);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': MIME_TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});

const relay = createRelay();
relay.attach(server, { exclusive: true });
server.listen(PORT, HOST, () => console.log(`Plushie World: http://${HOST}:${PORT}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    relay.close();
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
