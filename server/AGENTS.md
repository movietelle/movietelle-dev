# Server Guidelines

## Stack & runtime

- Express + TypeScript (ESM, `"type": "module"`); use `.js` extensions in relative imports.
- Postgres on Neon; Node ≥20.19.0. Compile to `server/dist/` and run `node dist/src/index.js`.
- Env is loaded from `server/.env.local` only (`load-env.ts`); never commit it. `neon deploy` from `server/` refreshes it.
- Never run the Neon CLI from the repo root.

## Layering (strict)

Dependencies flow one way: **route/controller → domain service → repository**. No layer imports upward.

- `routes/*` and `middleware/*` are thin: parse/validate input → call a domain service → map the typed result to an HTTP status/body.
- Domain services live in `booking/`, `tenancy/`, `guest/`, `public/`, `admin/`, `settings/`, `staff/`.
- `repositories/*` owns all data access: `pool.query`, `client.query`, and `withTransaction`. Routes and domain services must never import `db*` or issue SQL (enforced by `server/.oxlintrc.json`).
- Enforced by oxlint: routes/middleware cannot import `repositories/*`; repositories cannot import domain modules (`booking/`, `tenancy/`, `guest/`, `public/`, `admin/`, `settings/`, `staff/`, `routes/`).
- Policy helpers stay with their domain (e.g. role checks in `tenancy/organization-members.ts`, ownership in `tenancy/resource-ownership.ts`).

## Auth, tenancy & routes

- `requireAdminAuth` verifies Bearer JWTs (`iss`/`aud` = auth URL origin); `/admin/*` routes resolve the organization from `X-Organization-Slug` and check `organization_members` role `owner`/`admin`/`staff`.
- `PLATFORM_ADMIN_USER_IDS` gates the platform listing-review desk; org-scoped routes still require membership.
- Staff state transitions mirror the client guards and return **409** on invalid transitions. Staff API errors use `{ error: { message } }`; guest API errors throw `Error` with `code` (`not_found` | `expired` | `invalid`).
- The API surface is defined by `server/src/app.ts`; diagnostics live under `/api/neon/*`.

## Data & migrations

- Schema is numbered SQL in `server/migrations/` (`001_*`…). Apply with `npm run migrate` from the root; do not edit applied migrations casually.
- No demo/seed data is created on boot. `GET /api/snapshot` returns Postgres rows only.
- Startup runs migrations/prepare via `server/src/db/`.

## Commands

From the repository root:

```sh
npm run dev:server       # tsx watch; needs server/.env.local
npm run migrate          # apply pending migrations without starting HTTP
npm run build            # both workspaces
npm run lint             # oxlint per workspace
npm run typecheck
npm run test --workspace=@movietelle/server   # unit + integration (integration needs DATABASE_URL and can be slow)
```

Server unit tests only (fast):

```sh
cd server && ./node_modules/.bin/tsx --test $(find src -name '*.test.ts' ! -name '*.integration.test.ts')
```

## Conventions

- `kebab-case` files; TypeScript; ESM `.js` extensions; Biome formatting at the root; oxlint per workspace.
- Services return typed result unions; routes map them to status codes/messages.
- Commit messages: Conventional Commits (`fix(server): …`, `refactor(server): …`). No commit bodies or `Co-authored-by` trailers unless requested.
- Only commit when the user asks.

## Further reading

- `../AGENTS.md` — monorepo architecture, contracts, and testing.
