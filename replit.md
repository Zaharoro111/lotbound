# Lotbound: City of Deals

Мультиплеерная онлайн-стратегия о недвижимости с комнатами, профилем игрока, косметикой и социальными функциями.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port is set by the managed workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/monopoly-online` — React/Vite app, pages, components, responsive styles and translations.
- `artifacts/api-server` — Express routes and game/economy rules.
- `lib/db/src/schema` — source of truth for PostgreSQL tables and Drizzle schema.
- `lib/api-spec/openapi.yaml` — API contract; regenerate clients and Zod validators with `pnpm --filter @workspace/api-spec run codegen`.
- `artifacts/monopoly-online/src/lib/i18n.ts` — supported UI locales and translated strings.

## Architecture decisions

- Profile coins are separate from cash inside a game room; the 10,000,000 profile-coin signup bonus does not change match starting cash.
- Weekly check-ins use the Europe/Kyiv calendar, Monday through Sunday, and each day can be claimed once.
- VIP gives 15% more profile XP and private casual-room options, but no ranked-match advantage.
- Roulette costs 500 gems and awards cosmetics only; every eligible unowned cosmetic has an equal chance, and `requestId` prevents repeat charges.
- Clan membership is limited to one clan per profile; tournament points come from completed human matches, with cosmetic frames for the top three clans.

## Product

Players can enter as guests, create rooms and play with friends, earn profile rewards, collect cosmetics, join clans, and compete in weekly clan standings. Room administration is restricted to `Admin1488`, and those economy controls stay out of public chat.

## User preferences

- Keep profile coins and in-room game money separate; do not add a shop that spends room money outside its room.
- Do not publish room economy changes made by `Admin1488` into the public game chat.

## Gotchas

- Keep date-only API values as plain strings in OpenAPI. Marking them `format: date` makes generated response validation serialize them as midnight ISO timestamps.
- After changing `openapi.yaml`, run API codegen before typechecking or restarting the API.
- Apply schema changes to the development database with `pnpm --filter @workspace/db run push`; do not add startup-time DDL or manually migrate production.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
