#!/bin/sh
# Starts the app with an empty database of its own.
set -e
state=.wrangler/e2e
rm -rf "$state"
mkdir -p "$state"
npx wrangler d1 migrations apply DB --local --persist-to "$state"
exec npx wrangler dev --port "$PORT" --persist-to "$state" \
  --env-file .dev.vars.example >"$state/server.log" 2>&1
