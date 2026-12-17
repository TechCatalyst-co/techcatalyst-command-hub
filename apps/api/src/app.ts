import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { Logger } from "pino";

export interface AppDeps {
  webOrigins: string[];
  logger: Logger;
  /** Returns true when the database answers a ping. */
  dbPing: () => Promise<boolean>;
  version?: string;
}

type AppEnv = { Variables: { requestId: string } };

export function createApp({ webOrigins, logger, dbPing, version = "dev" }: AppDeps) {
  const app = new Hono<AppEnv>();
  const allowed = new Set(webOrigins);

  app.use(requestId());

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

  app.use(
    "/v1/*",
    cors({
      origin: (origin) => (allowed.has(origin) ? origin : null),
      credentials: true,
      allowMethods: ["GET", "POST", "PATCH", "DELETE"],
      allowHeaders: ["Content-Type"],
      maxAge: 600,
    }),
  );

  // Reject state-changing requests from browsers on other origins (CSRF guard
  // on top of SameSite cookies).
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

  /** Liveness: the process is up. Used by Render's health check. */
  app.get("/healthz", (c) => c.json({ status: "ok", version }));

  /** Readiness: dependencies are reachable. */
  app.get("/readyz", async (c) => {
    const db = await dbPing();
    return c.json({ status: db ? "ok" : "degraded", checks: { db } }, db ? 200 : 503);
  });

  const v1 = new Hono<AppEnv>();
  v1.get("/", (c) => c.json({ name: "TechCatalyst Command Center API", version }));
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
