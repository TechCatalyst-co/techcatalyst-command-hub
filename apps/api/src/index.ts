import { serve } from "@hono/node-server";
import pino from "pino";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { connectDatabase } from "./db";
import { loadEnv } from "./env";
import { ensureIndexes } from "./indexes";
import { memoryMailer, resendMailer } from "./mailer";

const env = loadEnv();
const logger = pino({
  level: env.LOG_LEVEL,
  redact: ["req.headers.cookie", "req.headers.authorization", "*.password", "*.token"],
});

const database = await connectDatabase(env);
await ensureIndexes(database.db);

const mailer = env.RESEND_API_KEY
  ? resendMailer(env.RESEND_API_KEY, env.EMAIL_FROM, logger)
  : memoryMailer(logger);
const auth = createAuth({ env, db: database.db, client: database.client, mailer, logger });

const app = createApp({
  db: database.db,
  auth,
  mailer,
  logger,
  webUrl: env.WEB_ORIGINS[0]!,
  webOrigins: env.WEB_ORIGINS,
  clientIpHeader: env.CLIENT_IP_HEADER,
  dbPing: database.ping,
  version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? "dev",
});

const server = serve({ fetch: app.fetch, port: env.PORT, hostname: "0.0.0.0" }, (info) => {
  logger.info({ port: info.port }, "api listening");
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutting down");
  server.close();
  await database.close();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
