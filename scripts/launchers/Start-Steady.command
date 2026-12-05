#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ is required to run Steady (https://nodejs.org/)."
  exit 1
fi
export STEADY_HOST=0.0.0.0
node server.mjs &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
sleep 1
open http://127.0.0.1:4173
wait $SERVER_PID
