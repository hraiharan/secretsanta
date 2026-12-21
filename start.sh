#!/usr/bin/env bash
# Secret Santa House: start the local test server (Mac / Linux).
#   ./start.sh          this computer only        http://localhost:8787
#   ./start.sh phone    also phones on the same Wi-Fi
# Press Ctrl+C to stop.
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is needed (version 20 or newer): https://nodejs.org"
  exit 1
fi

# First run on this computer: make the local secret and switch on the test sign-in.
if [ ! -f .dev.vars ]; then
  secret=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  printf 'SESSION_SECRET=%s\nDEV_LOGIN=1\n' "$secret" > .dev.vars
  echo "Made .dev.vars (local secret + test sign-in). Never share or commit it."
fi

ip=127.0.0.1
lan=""
if [ "$1" = "phone" ]; then
  ip=0.0.0.0
  lan=$(hostname -I 2>/dev/null | awk '{print $1}')
  [ -z "$lan" ] && lan=$(ipconfig getifaddr en0 2>/dev/null || true)
fi

echo
echo "  Secret Santa House"
echo "  On this computer:      http://localhost:8787"
[ -n "$lan" ] && echo "  On your phone (Wi-Fi): http://$lan:8787"
echo "  Sign in with \"Local test sign-in\" (Google sign-in works once it is online)."
echo "  Press Ctrl+C to stop."
echo

# open the browser once the server has had a moment to start
( sleep 8; xdg-open http://localhost:8787 >/dev/null 2>&1 || open http://localhost:8787 >/dev/null 2>&1 || true ) &

exec npx --yes wrangler@4.150.0 dev --port 8787 --ip "$ip"
