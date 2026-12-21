#!/usr/bin/env bash
# Start the birthday house.
#   ./start.sh            solo / same-screen / same-Wi-Fi play   (default port 8770)
#   ./start.sh online     players on different laptops in different places (internet link via Cloudflare)
#   ./start.sh [online] [port]
cd "$(dirname "$0")" || exit 1

ONLINE=""
if [ "$1" = "online" ]; then ONLINE=1; shift; fi
PORT=${1:-8770}
ROOM=birthday

port_free() {
  if command -v python3 >/dev/null 2>&1; then python3 -c "import socket,sys; s=socket.socket(); s.bind(('', $1)); s.close()" 2>/dev/null
  else ! (exec 3<>/dev/tcp/127.0.0.1/"$1") 2>/dev/null; fi
}
while ! port_free "$PORT"; do PORT=$((PORT + 1)); done

open_browser() {
  ( sleep 1
    if command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1
    elif command -v open >/dev/null 2>&1; then open "$1"
    fi ) &
}

# ───────── online: internet link through a Cloudflare quick tunnel ─────────
if [ -n "$ONLINE" ]; then
  command -v node >/dev/null 2>&1 || { echo "Online play needs Node.js: https://nodejs.org"; exit 1; }
  CF=$(command -v cloudflared || echo "$HOME/.local/bin/cloudflared")
  if [ ! -x "$CF" ]; then
    echo "Online play needs cloudflared (free, no account):"
    echo "  https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    exit 1
  fi
  KEY=$(LC_ALL=C tr -dc 'a-z0-9' </dev/urandom | head -c 8)
  LOG=$(mktemp)
  BH_KEY="$KEY" node server.js "$PORT" >/dev/null & SERVER=$!
  "$CF" tunnel --no-autoupdate --url "http://localhost:$PORT" >"$LOG" 2>&1 & TUNNEL=$!
  trap 'kill $SERVER $TUNNEL 2>/dev/null; rm -f "$LOG"' EXIT INT TERM

  echo "Starting the game server and an internet link (takes a few seconds)…"
  PUBLIC=""
  for _ in $(seq 1 45); do
    PUBLIC=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG" | head -1)
    [ -n "$PUBLIC" ] && break
    kill -0 $TUNNEL 2>/dev/null || break
    sleep 1
  done
  if [ -z "$PUBLIC" ]; then
    echo "Could not open the internet link. cloudflared said:"; tail -n 15 "$LOG"; exit 1
  fi

  echo
  echo "  Birthday house is ONLINE"
  echo
  echo "  Send this link to the other player (works from anywhere):"
  echo "    $PUBLIC/?room=$ROOM&key=$KEY"
  echo
  echo "  You (on this laptop):  http://localhost:$PORT/?room=$ROOM&key=$KEY"
  echo
  echo "  Both: open the link → type your name → Play together."
  echo "  The link changes every time you start, and stops working when you press Ctrl+C."
  echo
  open_browser "http://localhost:$PORT/?room=$ROOM&key=$KEY"
  wait $SERVER
  exit 0
fi

# ───────── local: solo, same screen, or same Wi-Fi ─────────
open_browser "http://localhost:$PORT"
if command -v node >/dev/null 2>&1; then
  exec node server.js "$PORT"
fi
echo "Node.js is not installed, so only solo / same-screen play is available."
echo "Birthday house running at http://localhost:$PORT — Ctrl+C to stop."
if command -v python3 >/dev/null 2>&1; then exec python3 -m http.server "$PORT"; fi
exec python -m http.server "$PORT"
