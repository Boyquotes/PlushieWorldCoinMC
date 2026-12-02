#!/usr/bin/env bash
# Starts plushie-api (prices) and plushie-world (the game) together. Ctrl+C stops both.
# With --lan, the phones, tablets, and computers of the same network can play too.
set -euo pipefail
# Each program gets its own process group: stopping one also stops what it started, and nothing else.
set -m

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$ROOT/plushie-api"
GAME_DIR="$ROOT/plushie-world"
API_ENV="$API_DIR/.env"
GAME_PORT=5180
API_PID=''
LAN_IP=''
GAME_PID=''

fail() {
  echo "Error: $*" >&2
  exit 1
}

# The value of a variable in plushie-api's .env.
env_value() {
  sed -n "s/^$1=//p" "$API_ENV" | head -n 1
}

install_if_missing() {
  [[ -x "$1/node_modules/.bin/$2" ]] && return
  echo "Installing $(basename "$1")..."
  (cd "$1" && npm install)
}

require_free_port() {
  if lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; then
    fail "port $1 is already used ($2). Stop what uses it first: lsof -nP -iTCP:$1 -sTCP:LISTEN"
  fi
}

is_running() {
  [[ -n "$1" ]] && kill -0 "$1" 2>/dev/null
}

stop_all() {
  trap - EXIT INT TERM
  for pid in "$API_PID" "$GAME_PID"; do
    [[ -n "$pid" ]] && kill -TERM -- "-$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
  echo 'Stopped.'
}

# Waits until a program answers on its port.
wait_for_port() {
  local pid="$1" port="$2" name="$3"
  for _ in {1..120}; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then return; fi
    is_running "$pid" || fail "$name stopped: see its messages above."
    sleep 0.5
  done
  fail "$name did not start in time."
}

# This computer's address on its network.
find_lan_ip() {
  node -p "Object.values(os.networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address ?? ''"
}

command -v node >/dev/null || fail 'Node is missing: install version 22.18 or newer.'
[[ -f "$API_ENV" ]] || fail "plushie-api/.env is missing: copy plushie-api/.env.example to it and put your key in."
API_PORT="$(env_value PORT)"
[[ -n "$API_PORT" ]] || fail 'PORT is missing in plushie-api/.env.'

GAME_OPTIONS=(--strictPort --port "$GAME_PORT")
if [[ "${1:-}" == --lan ]]; then
  LAN_IP="$(find_lan_ip)"
  [[ -n "$LAN_IP" ]] || fail 'this computer is on no network.'
  # These win over plushie-api's .env.
  export HOST=0.0.0.0
  CORS_ORIGINS="$(env_value CORS_ORIGINS),http://$LAN_IP:$GAME_PORT"
  export CORS_ORIGINS
  GAME_OPTIONS+=(--host)
elif [[ -n "${1:-}" ]]; then
  fail "unknown option: $1 (there is only --lan)."
fi

install_if_missing "$API_DIR" nest
install_if_missing "$GAME_DIR" vite
require_free_port "$API_PORT" 'the API'
require_free_port "$GAME_PORT" 'the game'

trap stop_all EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

(cd "$API_DIR" && exec npm run dev -- --preserveWatchOutput) </dev/null &
API_PID=$!
(cd "$GAME_DIR" && exec npm run dev -- "${GAME_OPTIONS[@]}") </dev/null &
GAME_PID=$!

wait_for_port "$API_PID" "$API_PORT" 'The API'
wait_for_port "$GAME_PID" "$GAME_PORT" 'The game'
echo
echo "Game:  http://localhost:$GAME_PORT"
[[ -z "$LAN_IP" ]] || echo "Other devices of the network: http://$LAN_IP:$GAME_PORT"
echo "API:   http://127.0.0.1:$API_PORT/status"
echo 'Ctrl+C stops both.'

while is_running "$API_PID" && is_running "$GAME_PID"; do sleep 1; done
fail 'a program stopped: see its messages above.'
