# TechCatalyst Command Center

Central hub for monitoring and launching every service and website TechCatalyst hosts or maintains.

The product requirements live in [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md); deployment steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Layout

| Path              | What it is                                                                   | Hosted on    |
| ----------------- | ---------------------------------------------------------------------------- | ------------ |
| `apps/web`        | TanStack Start + React 19 + Tailwind UI                                      | Netlify      |
| `apps/api`        | Hono API on Node 22, MongoDB driver                                          | Render       |
| `packages/shared` | Domain types, role matrix, zod request schemas shared by the web app and API | (bundled in) |

The API is the source of truth for authentication and permissions. Role checks in the web app only decide what to show.

> **Status:** the web app still runs on its in-memory demo store (any password signs in). Real authentication and persistence arrive in the next phase; see the plan linked in the PR.

## Development

Requires Node 22.12+ (`nvm use`).

```bash
npm install            # installs every workspace
npm run dev:web        # http://localhost:3000
cp apps/api/.env.example apps/api/.env   # then fill MONGODB_URI
npm run dev:api        # http://localhost:8080/healthz
```

Before pushing:

```bash
npm run check          # lint, typecheck, tests, build (what CI runs)
npm run format         # Prettier
```
