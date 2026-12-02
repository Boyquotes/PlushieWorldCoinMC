import { readFileSync } from 'node:fs';
import { defineConfig, type Connect, type HttpServer, type Plugin } from 'vite';
import { answerFromApi, isApiRequest } from './server/apiProxy.ts';
import { createRelay } from './server/relay.ts';

/** The multiplayer relay and plushie-api on the dev and preview servers, as in production (server/index.ts). */
const gameServer: Plugin = {
  name: 'plushie-game-server',
  configureServer: (server) => {
    attachRelay(server.httpServer);
    server.middlewares.use(api);
  },
  configurePreviewServer: (server) => {
    attachRelay(server.httpServer);
    server.middlewares.use(api);
  },
};

function attachRelay(httpServer: HttpServer | null) {
  if (!httpServer) return;
  const relay = createRelay();
  relay.attach(httpServer);
  httpServer.on('close', () => relay.close());
}

const api: Connect.NextHandleFunction = (request, response, next) => {
  if (request.url && isApiRequest(request.url)) void answerFromApi(request.url, response);
  else next();
};

/** Secure (https), for VR, with the certificate that ../start.sh --https makes. */
function readCertificate() {
  const { TLS_CERT, TLS_KEY } = process.env;
  if (!TLS_CERT || !TLS_KEY) return undefined;
  // HTTP/1 only: the relay's WebSockets need it.
  return { cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY), ALPNProtocols: ['http/1.1'] };
}

const https = readCertificate();

export default defineConfig({
  server: { port: 5180, https },
  preview: { port: 5180, https },
  build: { target: 'es2022', chunkSizeWarningLimit: 4096 },
  plugins: [gameServer],
});
