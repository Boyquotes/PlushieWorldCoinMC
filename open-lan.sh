#!/usr/bin/env bash
# Opens the game already started on this computer (./start.sh) to the phones, tablets, computers, and VR headsets of the
# same network. Ctrl+C closes it again; the game goes on.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CERT_DIR="$ROOT/.certificate"
export GAME_PORT=5180 SECURE_PORT=5443
export TLS_CERT="$CERT_DIR/game.pem" TLS_KEY="$CERT_DIR/game-key.pem"

fail() {
  echo "Error: $*" >&2
  exit 1
}

command -v node >/dev/null || fail 'Node is missing: install version 22.18 or newer.'
# 169.254.*: an interface that got no address from any network.
LAN_IP="$(node -p "Object.values(os.networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))?.address ?? ''")"
[[ -n "$LAN_IP" ]] || fail 'this computer is on no network.'
export LAN_IP
lsof -nP -iTCP:"$GAME_PORT" -sTCP:LISTEN >/dev/null 2>&1 || fail 'the game is not started: ./start.sh'

# A certificate for this computer's address of now; browsers warn about it, as this computer made it itself.
mkdir -p "$CERT_DIR"
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj '/CN=Plushie World' \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:$LAN_IP" -addext 'extendedKeyUsage=serverAuth' \
  -keyout "$TLS_KEY" -out "$TLS_CERT" 2>/dev/null || fail 'the certificate could not be made (openssl).'
chmod 600 "$TLS_KEY"

exec node "$ROOT/plushie-world/server/lan.ts"
