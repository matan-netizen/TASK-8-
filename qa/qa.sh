#!/bin/sh
# QA harness: the ONE command the QA agent may run to use the product.
#
#   sh qa/qa.sh reset                              fresh data, (re)start the server
#   sh qa/qa.sh call <user> <METHOD> <path> [json] one HTTP request as a demo user
#   sh qa/qa.sh log                                last lines of the server log
#   sh qa/qa.sh stop                               stop the server
#
# <user> is m1 (manager), e1 / e2 (employees) or anon (no session).
# The server runs the production build in demo-AI mode (no API key), on its
# own data folder (.qa/), so QA never touches data/db.json.
# Requires `npm run build` once beforehand.

set -eu
cd "$(dirname "$0")/.."
ROOT=$(pwd)
QA="$ROOT/.qa"
PORT="${QA_PORT:-3013}"
BASE="http://localhost:$PORT"

stop() {
  if [ -f "$QA/server.pid" ]; then
    # The server runs in its own process group (setsid): kill the whole group,
    # or `next start` leaves its next-server child alive on the port.
    kill -- "-$(cat "$QA/server.pid")" 2>/dev/null || kill "$(cat "$QA/server.pid")" 2>/dev/null || true
    rm -f "$QA/server.pid"
    sleep 1
  fi
}

case "${1:-}" in
  reset)
    stop
    rm -rf "$QA"
    mkdir -p "$QA/data" "$QA/cookies"
    [ -d .next ] || { echo "No build found. Run: npm run build" >&2; exit 1; }
    env -u ANTHROPIC_API_KEY DATA_DIR="$QA/data" \
      SESSION_SECRET="qa-only-secret-qa-only-secret-qa-only-0001" \
      AI_RATE_LIMIT_PER_MIN=1000 LOGIN_RATE_LIMIT_PER_MIN=1000 \
      setsid nohup npx next start -p "$PORT" > "$QA/server.log" 2>&1 &
    echo $! > "$QA/server.pid"
    i=0
    until curl -sf "$BASE/api/health" > /dev/null 2>&1; do
      i=$((i + 1))
      [ "$i" -gt 60 ] && { echo "server did not start; see .qa/server.log" >&2; exit 1; }
      sleep 0.5
    done
    echo "reset: clean data, server up at $BASE (demo AI mode)"
    ;;

  call)
    [ $# -ge 4 ] || { echo "usage: sh qa/qa.sh call <m1|e1|e2|anon> <METHOD> <path> [json]" >&2; exit 2; }
    user=$2; method=$3; path=$4; body=${5:-}
    cookie=""
    if [ "$user" != "anon" ]; then
      jar="$QA/cookies/$user"
      if [ ! -s "$jar" ]; then
        curl -s -D - -o /dev/null -H 'Content-Type: application/json' \
          -d "{\"userId\":\"$user\"}" "$BASE/api/session" \
          | tr -d '\r' | sed -n 's/^[Ss]et-[Cc]ookie: demo_user=\([^;]*\).*/\1/p' > "$jar"
      fi
      cookie="demo_user=$(cat "$jar")"
    fi
    out="$QA/last-body"
    if [ -n "$body" ]; then
      code=$(curl -s -o "$out" -w '%{http_code}' -X "$method" -H "Cookie: $cookie" \
        -H 'Content-Type: application/json' --data-binary "$body" "$BASE$path")
    else
      code=$(curl -s -o "$out" -w '%{http_code}' -X "$method" -H "Cookie: $cookie" "$BASE$path")
    fi
    echo "$method $path as $user -> status: $code"
    cat "$out"; echo
    ;;

  log)  tail -n "${2:-40}" "$QA/server.log" ;;
  stop) stop; echo "stopped" ;;
  *)    sed -n '2,13p' "$0"; exit 2 ;;
esac
