import type { HealthStatus } from "@techcatalyst/shared";
import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import type { Logger } from "pino";
import { writeAudit } from "../audit";
import { notifications, services, type ServiceDoc } from "../data";
import { probe as defaultProbe, type Probe, type ProbeResult } from "./probe";

/** One sample in the `healthChecks` time-series collection. */
export interface HealthCheckDoc {
  checkedAt: Date;
  meta: { tenantId: string; serviceId: string };
  ok: boolean;
  latencyMs: number;
  statusCode?: number;
  error?: string;
}

export const healthChecks = (db: Db) => db.collection<HealthCheckDoc>("healthChecks");

/** Consecutive failures before a service is marked offline (avoids flapping on one blip). */
export const FAILURES_BEFORE_OFFLINE = 2;
/** Responses slower than this mark the service degraded. */
export const SLOW_MS = 3_000;
const CONCURRENCY = 10;

export interface RunOptions {
  db: Db;
  logger: Logger;
  probe?: Probe;
  allowPrivate?: boolean;
  now?: () => Date;
}

export interface RunSummary {
  checked: number;
  changed: number;
  failed: number;
}

/** Works out the next health from the previous state and this probe. */
export function nextHealth(
  previous: HealthStatus,
  failuresBefore: number,
  result: ProbeResult,
): { health: HealthStatus; failures: number } {
  if (result.ok) {
    return { health: result.latencyMs > SLOW_MS ? "degraded" : "online", failures: 0 };
  }
  const failures = failuresBefore + 1;
  if (failures >= FAILURES_BEFORE_OFFLINE) return { health: "offline", failures };
  // First failure: hold the current state until the next check confirms it.
  return { health: previous, failures };
}

async function checkOne(doc: ServiceDoc, opts: Required<Omit<RunOptions, "logger">> & RunOptions) {
  const { db, logger } = opts;
  const url = doc.healthCheckUrl ?? doc.serviceUrl!;
  const result = await opts.probe(url, { allowPrivate: opts.allowPrivate });
  const checkedAt = opts.now();

  await healthChecks(db).insertOne({
    checkedAt,
    meta: { tenantId: doc.tenantId, serviceId: doc._id },
    ok: result.ok,
    latencyMs: result.latencyMs,
    ...(result.statusCode !== undefined && { statusCode: result.statusCode }),
    ...(result.error && { error: result.error }),
  });

  const { health, failures } = nextHealth(doc.health, doc.healthFailures ?? 0, result);
  // Only update if nobody changed the service since we read it.
  const update = await services(db).updateOne(
    { _id: doc._id, tenantId: doc.tenantId, health: doc.health },
    {
      $set: {
        health,
        healthFailures: failures,
        healthCheckedAt: checkedAt,
        ...(result.ok && { lastLatencyMs: result.latencyMs }),
      },
    },
  );
  const changed = update.modifiedCount > 0 && health !== doc.health;
  if (!changed) return { ok: result.ok, changed: false };

  logger.info(
    { serviceId: doc._id, from: doc.health, to: health, result },
    "service health changed",
  );
  await writeAudit(db, {
    tenantId: doc.tenantId,
    action: "service.health_changed",
    targetType: "service",
    targetId: doc._id,
    targetLabel: doc.name,
    status: health === "online" ? "success" : "warning",
    details: `${doc.health} → ${health} (automated check${result.error ? `: ${result.error}` : ""})`,
  });

  const wasDown = doc.health === "offline" || doc.health === "degraded";
  if (health === "offline" || health === "degraded") {
    await notifications(db).insertOne({
      _id: randomUUID(),
      tenantId: doc.tenantId,
      title: `${doc.name} is ${health}`,
      message:
        health === "offline"
          ? `Failed ${failures} checks in a row${result.error ? ` (${result.error})` : ""}.`
          : `Responding slowly (${result.latencyMs} ms).`,
      type: "service_down",
      severity: health === "offline" ? "critical" : "warning",
      readBy: [],
      createdAt: checkedAt,
    });
  } else if (health === "online" && wasDown) {
    await notifications(db).insertOne({
      _id: randomUUID(),
      tenantId: doc.tenantId,
      title: `${doc.name} recovered`,
      message: `Back online after being ${doc.health} (${result.latencyMs} ms).`,
      type: "service_down",
      severity: "info",
      readBy: [],
      createdAt: checkedAt,
    });
  }
  return { ok: result.ok, changed: true };
}

/**
 * Probes every active service that has a URL, across all tenants, records a
 * sample for each, and updates health with flap protection. Safe to run on a
 * schedule; one service failing never stops the rest.
 */
export async function runHealthChecks(opts: RunOptions): Promise<RunSummary> {
  const full = {
    probe: defaultProbe,
    allowPrivate: false,
    now: () => new Date(),
    ...opts,
  };
  const due = await services(opts.db)
    .find({
      status: "active",
      // Health set to maintenance by hand pauses automated checks.
      health: { $ne: "maintenance" },
      archivedAt: { $exists: false },
      $or: [
        { serviceUrl: { $exists: true, $ne: "" } },
        { healthCheckUrl: { $exists: true, $ne: "" } },
      ],
    })
    .toArray();

  const summary: RunSummary = { checked: 0, changed: 0, failed: 0 };
  let next = 0;
  async function worker() {
    while (next < due.length) {
      const doc = due[next++]!;
      try {
        const r = await checkOne(doc, full);
        summary.checked++;
        if (r.changed) summary.changed++;
        if (!r.ok) summary.failed++;
      } catch (err) {
        opts.logger.error({ err, serviceId: doc._id }, "health check failed to record");
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker));
  return summary;
}
