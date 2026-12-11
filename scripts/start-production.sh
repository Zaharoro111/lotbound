#!/bin/sh
# Production start for Docker hosts: bring the database schema up to date, then run the server.
# The schema step never deletes data on its own: if a change would, it stops and the server starts anyway.
cd /app/lib/db && pnpm exec drizzle-kit push --config ./drizzle.config.ts </dev/null || echo "Schema update skipped; check the database."
cd /app && exec node --enable-source-maps artifacts/api-server/dist/index.mjs
