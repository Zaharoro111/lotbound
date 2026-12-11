# Lotbound: City of Deals — one container with the game website and the API.
# Works on any Docker host (Render, Railway, Fly.io, Koyeb, a VPS...).
# Needs: DATABASE_URL (PostgreSQL). Recommended: SESSION_SECRET, ADMIN_PASSWORD.
FROM node:24-bookworm-slim

WORKDIR /app
RUN npm install -g pnpm@10 && apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

COPY . .
# Dev dependencies are needed to build, so NODE_ENV is set only afterwards.
RUN pnpm install --no-frozen-lockfile

# Website (Vite) -> artifacts/monopoly-online/dist/public, pre-compressed; API -> artifacts/api-server/dist.
RUN PORT=8080 BASE_PATH=/ pnpm --filter @workspace/monopoly-online run build \
 && node artifacts/monopoly-online/scripts/precompress.mjs artifacts/monopoly-online/dist/public \
 && pnpm --filter @workspace/api-server run build

ENV NODE_ENV=production \
    PORT=8080 \
    STATIC_DIR=/app/artifacts/monopoly-online/dist/public
EXPOSE 8080

# Creates/updates the database tables, then starts the server.
CMD ["sh", "scripts/start-production.sh"]
