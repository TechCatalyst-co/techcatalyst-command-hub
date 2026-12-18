import type { ServiceUptime } from "@techcatalyst/shared";
import type { Db } from "mongodb";
import { healthChecks } from "./runner";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 24-hour uptime, average latency and an hourly breakdown for every checked service in a tenant. */
export async function uptimeSummary(db: Db, tenantId: string, now = new Date()) {
  const rows = await healthChecks(db)
    .aggregate<{
      _id: { serviceId: string; hour: Date };
      checks: number;
      okChecks: number;
      latencySum: number;
    }>([
      {
        $match: {
          "meta.tenantId": tenantId,
          checkedAt: { $gte: new Date(now.getTime() - DAY_MS) },
        },
      },
      {
        $group: {
          _id: {
            serviceId: "$meta.serviceId",
            hour: { $dateTrunc: { date: "$checkedAt", unit: "hour" } },
          },
          checks: { $sum: 1 },
          okChecks: { $sum: { $cond: ["$ok", 1, 0] } },
          latencySum: { $sum: { $cond: ["$ok", "$latencyMs", 0] } },
        },
      },
      { $sort: { "_id.hour": 1 } },
    ])
    .toArray();

  const byService = new Map<
    string,
    { checks: number; ok: number; latency: number; hourly: ServiceUptime["hourly"] }
  >();
  for (const r of rows) {
    const s = byService.get(r._id.serviceId) ?? { checks: 0, ok: 0, latency: 0, hourly: [] };
    s.checks += r.checks;
    s.ok += r.okChecks;
    s.latency += r.latencySum;
    s.hourly.push({ hour: r._id.hour.toISOString(), uptime: r.okChecks / r.checks });
    byService.set(r._id.serviceId, s);
  }
  return [...byService].map(([serviceId, s]): ServiceUptime => ({
    serviceId,
    checks: s.checks,
    uptime: s.checks ? s.ok / s.checks : null,
    avgLatencyMs: s.ok ? Math.round(s.latency / s.ok) : null,
    hourly: s.hourly,
  }));
}
