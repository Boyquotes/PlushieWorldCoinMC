// Opens the game, which only listens to this computer, to the devices of the same network: as it is (http), and secure
// (https), which VR headsets need. Both lead to the same game, so that all can be in the same room. Nothing else is
// opened: the game's server gives plushie-api's answers itself.
import { readFileSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { createServer as createSecureServer } from 'node:tls';

const { LAN_IP, TLS_CERT, TLS_KEY } = process.env;
const GAME_PORT = Number(process.env.GAME_PORT ?? 5180);
const SECURE_PORT = Number(process.env.SECURE_PORT ?? 5443);

/** Passes everything on to the game, both ways. */
function forward(client: Socket) {
  const game = connect(GAME_PORT, 'localhost');
  const close = () => {
    client.destroy();
    game.destroy();
  };
  for (const socket of [client, game]) socket.on('error', close).on('close', close);
  client.pipe(game).pipe(client);
}

function listen(server: Server, port: number) {
  server.on('error', (error) => {
    console.error(`Port ${port} of ${LAN_IP} could not be opened: ${error.message}`);
    process.exit(1);
  });
  server.listen(port, LAN_IP);
}

if (!LAN_IP || !TLS_CERT || !TLS_KEY) throw new Error('LAN_IP, TLS_CERT, and TLS_KEY are needed: see ../open-lan.sh.');
listen(createServer(forward), GAME_PORT);
const secure = createSecureServer({ cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) }, forward);
// A device that refuses the certificate.
secure.on('tlsClientError', () => {});
listen(secure, SECURE_PORT);

console.log(`Phones, tablets, computers:  http://${LAN_IP}:${GAME_PORT}`);
console.log(`VR headsets:                 https://${LAN_IP}:${SECURE_PORT}`);
