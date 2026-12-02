import { defineConfig, type HttpServer, type Plugin } from 'vite';
import { createRelay } from './server/relay.ts';

/** The multiplayer relay on the dev and preview servers, at the same address as in production (server/index.ts). */
const multiplayerRelay: Plugin = {
  name: 'plushie-multiplayer-relay',
  configureServer: (server) => attachRelay(server.httpServer),
  configurePreviewServer: (server) => attachRelay(server.httpServer),
};

function attachRelay(httpServer: HttpServer | null) {
  if (!httpServer) return;
  const relay = createRelay();
  relay.attach(httpServer);
  httpServer.on('close', () => relay.close());
}

export default defineConfig({
  server: { port: 5180 },
  preview: { port: 5180 },
  build: { target: 'es2022', chunkSizeWarningLimit: 4096 },
  plugins: [multiplayerRelay],
});
