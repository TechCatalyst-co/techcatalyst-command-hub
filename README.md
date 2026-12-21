# TechCatalyst Command Center
_Main:_
[![CI (main)](https://github.com/TechCatalyst-co/techcatalyst-command-center/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/TechCatalyst-co/techcatalyst-command-center/actions/workflows/ci.yml?query=branch%3Amain)
_Development:_
[![CI (development)](https://github.com/TechCatalyst-co/techcatalyst-command-center/actions/workflows/ci.yml/badge.svg?branch=development)](https://github.com/TechCatalyst-co/techcatalyst-command-center/actions/workflows/ci.yml?query=branch%3Adevelopment)

Central hub for monitoring and launching every service and website TechCatalyst hosts or maintains.

The product requirements live in [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md); deployment steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Layout

| Path              | What it is                                                                   | Hosted on    |
| ----------------- | ---------------------------------------------------------------------------- | ------------ |
| `apps/web`        | TanStack Start + React 19 + Tailwind UI                                      | Netlify      |
| `apps/api`        | Hono API on Node 22, MongoDB driver                                          | Render       |
| `packages/shared` | Domain types, role matrix, zod request schemas shared by the web app and API | (bundled in) |

The API is the source of truth for authentication and permissions. Role checks in the web app only decide what to show.

## Development

Requires Node 22.12+ (`nvm use`).

```bash
npm install            # installs every workspace
# MongoDB with transactions needs a replica set; a local single-node one:
docker run -d --name mongo -p 27017:27017 mongo:8 --replSet rs0
docker exec mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'

cp apps/api/.env.example apps/api/.env   # MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true
cp apps/web/.env.example apps/web/.env.local
npm run dev:api        # http://localhost:8080/healthz
npm run dev:web        # http://localhost:3000

# First admin (prints the set-password link when Resend isn't configured):
npm run build -w @techcatalyst/api
npm run bootstrap -w @techcatalyst/api -- --email you@example.com --name "You"
```

API integration tests run against MongoDB when `MONGODB_TEST_URI` is set (CI always sets it).

Before pushing:

```bash
npm run check          # lint, typecheck, tests, build (what CI runs)
npm run format         # Prettier
```
