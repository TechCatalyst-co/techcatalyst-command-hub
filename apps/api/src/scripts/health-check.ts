/**
 * Runs one round of health checks and exits. Scheduled as a Render cron job
 * (see render.yaml). Locally, after `npm run build -w @techcatalyst/api`:
 *   npm run health:check -w @techcatalyst/api
 * Needs only MONGODB_URI (and optionally MONGODB_DB, LOG_LEVEL).
 */
import pino from "pino";
import { z } from "zod";
import { connectDatabase } from "../db";
import { runHealthChecks } from "../health/runner";

const env = z
  .object({
    MONGODB_URI: z.string().startsWith("mongodb"),
    MONGODB_DB: z.string().min(1).default("command_center"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  })
  .parse(process.env);

const logger = pino({ level: env.LOG_LEVEL });
const database = await connectDatabase(env);
try {
  const started = Date.now();
  const summary = await runHealthChecks({ db: database.db, logger });
  logger.info({ ...summary, durationMs: Date.now() - started }, "health checks complete");
} catch (err) {
  logger.error({ err }, "health check run failed");
  process.exitCode = 1;
} finally {
  await database.close();
}
