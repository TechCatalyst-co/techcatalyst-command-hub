import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv, Services } from "./context";
import { requireAuth } from "./middleware/auth";
import { auditRoutes } from "./routes/audit";
import { meRoutes } from "./routes/me";
import { notificationRoutes } from "./routes/notifications";
import { serviceRoutes } from "./routes/services";
import { tenantRoutes } from "./routes/tenant";
import { userRoutes } from "./routes/users";

export interface AppDeps extends Services {
  webOrigins: string[];
  /** Header carrying the real client IP (set by the hosting edge). */
  clientIpHeader: string;
  /** Returns true when the database answers a ping. */
  dbPing: () => Promise<boolean>;
  version?: string;
}

export function createApp(deps: AppDeps) {
  const { webOrigins, logger, dbPing, auth, clientIpHeader, version = "dev" } = deps;
  const app = new Hono<AppEnv>();
  const allowed = new Set(webOrigins);

  app.use(requestId());

  // Resolve the client IP once, from a header the edge sets and clients can't forge.
  app.use(async (c, next) => {
    const raw = c.req.header(clientIpHeader) ?? c.req.header("x-forwarded-for")?.split(",")[0];
    c.set("clientIp", raw?.trim().slice(0, 64) || undefined);
    await next();
  });

  app.use(async (c, next) => {
    const start = performance.now();
    await next();
    logger.info(
      {
        reqId: c.get("requestId"),
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Math.round(performance.now() - start),
      },
      "request",
    );
  });

  // API responses are JSON only, so the CSP can deny everything.
  app.use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
      crossOriginResourcePolicy: "same-site",
      referrerPolicy: "no-referrer",
    }),
  );

  const corsMw = cors({
    origin: (origin) => (allowed.has(origin) ? origin : null),
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowHeaders: ["Content-Type"],
    maxAge: 600,
  });
  app.use("/v1/*", corsMw);
  app.use("/api/auth/*", corsMw);

  // Reject state-changing requests from browsers on other origins (CSRF guard
  // on top of SameSite cookies). Better Auth runs its own origin check too.
  app.use("/v1/*", async (c, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      const origin = c.req.header("origin");
      if (origin && !allowed.has(origin)) {
        throw new HTTPException(403, { message: "Origin not allowed" });
      }
    }
    await next();
  });

  app.use("/v1/*", bodyLimit({ maxSize: 256 * 1024 }));
  app.use("/api/auth/*", bodyLimit({ maxSize: 32 * 1024 }));

  app.all("/api/auth/*", (c) => {
    // Hand Better Auth the client IP via a header we control (rate limits, sessions).
    const headers = new Headers(c.req.raw.headers);
    headers.delete("x-client-ip");
    const ip = c.get("clientIp");
    if (ip) headers.set("x-client-ip", ip);
    return auth.handler(new Request(c.req.raw, { headers }));
  });

  /** Liveness: the process is up. Used by Render's health check. */
  app.get("/healthz", (c) => c.json({ status: "ok", version }));

  /** Readiness: dependencies are reachable. */
  app.get("/readyz", async (c) => {
    const db = await dbPing();
    return c.json({ status: db ? "ok" : "degraded", checks: { db } }, db ? 200 : 503);
  });

  const v1 = new Hono<AppEnv>();
  v1.use(requireAuth(deps));
  v1.route("/me", meRoutes());
  v1.route("/tenant", tenantRoutes(deps));
  v1.route("/services", serviceRoutes(deps));
  v1.route("/users", userRoutes(deps));
  v1.route("/audit", auditRoutes(deps));
  v1.route("/notifications", notificationRoutes(deps));
  app.route("/v1", v1);

  app.notFound((c) => c.json({ error: "not_found" }, 404));

  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      return c.json({ error: err.message || "error" }, err.status);
    }
    logger.error({ err, reqId: c.get("requestId") }, "unhandled error");
    // Never leak internals to the client.
    return c.json({ error: "internal_error", requestId: c.get("requestId") }, 500);
  });

  return app;
}
