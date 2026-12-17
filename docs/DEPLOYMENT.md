# Deployment

| Piece    | Host          | Domain                              |
| -------- | ------------- | ----------------------------------- |
| Web      | Netlify       | `commandcenter.techcatalyst.co`     |
| API      | Render        | `api.commandcenter.techcatalyst.co` |
| Database | MongoDB Atlas | private, reached only by the API    |

Both hostnames sit under `techcatalyst.co`, so session cookies set by the API are same-site for the web app and work without third-party cookies.

## How sign-in works

- Accounts are invite-only. There is no public sign-up.
- Passwords are at least 12 characters, hashed by Better Auth. Five failed sign-ins per minute per IP are rate limited, and every failure is in the audit log.
- Platform Admins and Super Admins must enrol an authenticator app (TOTP) before they can use the hub. A Super Admin can change that policy in Settings → Security.
- Sessions last 12 hours, live in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie on the API domain, and are revoked when a user is suspended or resets their password.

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
5. **Create the first Super Admin** from the service's _Shell_ tab:

   ```bash
   npm run bootstrap -w @techcatalyst/api -- --email you@techcatalyst.co --name "Your Name"
   ```

   This creates the TechCatalyst tenant (default categories, MFA required for admins) and emails a set-password link valid for 72 hours. It refuses to run again once a Super Admin exists; invite everyone else from the Users page.

6. After the first sign-in from the real site, check the API log line for a request: if the audit log shows no IP for sign-ins, set `CLIENT_IP_HEADER` to the header Render forwards (for example `true-client-ip`).

## 4. Netlify (web)

1. _Add new site_ → _Import from Git_ → this repo.
2. **Base directory:** `apps/web`. Build command and publish directory come from [`apps/web/netlify.toml`](../apps/web/netlify.toml).
3. Add the custom domain `commandcenter.techcatalyst.co` and create the DNS record Netlify shows you.
4. `VITE_API_URL` is set in `netlify.toml`. Security headers (CSP, HSTS, frame denial) are set there too. If the API hostname changes, update `VITE_API_URL` and `connect-src` there, and `WEB_ORIGINS` / `API_URL` on Render.

## 5. Retire the old deployment

The Lovable / Cloudflare Worker build has been removed from the repo. Once the Netlify site is live, unpublish the old Lovable deployment so there is one public copy.
