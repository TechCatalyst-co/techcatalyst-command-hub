import { serve } from "@hono/node-server";
import pino from "pino";
import { createApp } from "./app";
import { connectDatabase } from "./db";
import { loadEnv } from "./env";
import { ensureIndexes } from "./indexes";

const env = loadEnv();
const logger = pino({
  level: env.LOG_LEVEL,
  redact: ["req.headers.cookie", "req.headers.authorization", "*.password", "*.token"],
});

const database = await connectDatabase(env);
await ensureIndexes(database.db);

const app = createApp({
  webOrigins: env.WEB_ORIGINS,
  logger,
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
