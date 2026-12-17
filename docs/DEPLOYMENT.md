# Deployment

| Piece    | Host          | Domain                              |
| -------- | ------------- | ----------------------------------- |
| Web      | Netlify       | `commandcenter.techcatalyst.co`     |
| API      | Render        | `api.commandcenter.techcatalyst.co` |
| Database | MongoDB Atlas | private, reached only by the API    |

Both hostnames sit under `techcatalyst.co`, so session cookies set by the API are same-site for the web app and work without third-party cookies.

## 1. MongoDB Atlas

1. Create a project and a cluster (M10+ for production backups; M0 is fine for a trial).
2. **Database Access:** create a user `command-center-api` with _readWrite_ on the `command_center` database only. Use a generated password.
3. **Network Access:** add Render's outbound IP ranges for your region (Render dashboard → service → _Outbound_). Avoid `0.0.0.0/0`.
4. Turn on continuous backups (M10+) and note the restore procedure.
5. Copy the `mongodb+srv://` connection string for step 2.

Indexes and the `healthChecks` time-series collection are created automatically when the API starts (`ensureIndexes`), or manually with `npm run db:indexes -w @techcatalyst/api` after a build.

## 2. Render (API)

1. Render dashboard → _New_ → _Blueprint_ → pick this repo. It reads [`render.yaml`](../render.yaml).
2. When prompted, set `MONGODB_URI` (the only secret).
3. After the first deploy, check `https://<service>.onrender.com/healthz` and `/readyz` (the latter confirms Atlas is reachable).
4. Add the custom domain `api.commandcenter.techcatalyst.co` and create the CNAME Render shows you.

## 3. Netlify (web)

1. _Add new site_ → _Import from Git_ → this repo.
2. **Base directory:** `apps/web`. Build command and publish directory come from [`apps/web/netlify.toml`](../apps/web/netlify.toml).
3. Add the custom domain `commandcenter.techcatalyst.co` and create the DNS record Netlify shows you.
4. Security headers (CSP, HSTS, frame denial) are set in `netlify.toml`. If the API hostname changes, update `connect-src` there and `WEB_ORIGINS` on Render.

## 4. Retire the old deployment

The Lovable / Cloudflare Worker build has been removed from the repo. Once the Netlify site is live, unpublish the old Lovable deployment so there is one public copy.
