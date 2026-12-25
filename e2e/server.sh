#!/bin/sh
# Starts the app with an empty database of its own.
set -e
state=".wrangler/e2e-$PORT"
rm -rf "$state"
mkdir -p "$state"
npx wrangler d1 migrations apply DB --local --persist-to "$state"
exec npx wrangler dev --port "$PORT" --inspector-port "$((PORT + 2))" --persist-to "$state" \
  --env-file .dev.vars.example \
  --var AI_KEY:pretend --var AI_MODEL:pretend --var "AI_ADDRESS:http://localhost:$AI_PORT/v1" >"$state/server.log" 2>&1
