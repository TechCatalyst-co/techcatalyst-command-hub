import pino from "pino";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs } from "../audit";
import { notifications, services } from "../data";
import { hasMongo, setup } from "../test/harness";
import type { ProbeResult } from "./probe";
import { healthChecks, nextHealth, runHealthChecks, SLOW_MS } from "./runner";

describe("nextHealth", () => {
  const up = { ok: true, latencyMs: 100 };
  const down = { ok: false, latencyMs: 0, error: "x" };
  it("needs two failures in a row to go offline", () => {
    expect(nextHealth("online", 0, down)).toEqual({ health: "online", failures: 1 });
    expect(nextHealth("online", 1, down)).toEqual({ health: "offline", failures: 2 });
    expect(nextHealth("offline", 5, up)).toEqual({ health: "online", failures: 0 });
  });
  it("marks slow responses degraded", () => {
    expect(nextHealth("online", 0, { ok: true, latencyMs: SLOW_MS + 1 }).health).toBe("degraded");
  });
});

describe.skipIf(!hasMongo)("runHealthChecks", () => {
  let h: Awaited<ReturnType<typeof setup>>;
  let ctx: Awaited<ReturnType<Awaited<ReturnType<typeof setup>>["tenantWithAdmin"]>>;
  const logger = pino({ level: "silent" });
  let next: ProbeResult = { ok: true, latencyMs: 120, statusCode: 200 };
  const probed: string[] = [];
  const run = () =>
    runHealthChecks({
      db: h.db,
      logger,
      probe: async (url) => {
        probed.push(url);
        return next;
      },
    });

  let id: string;
  beforeAll(async () => {
    h = await setup();
    ctx = await h.tenantWithAdmin("hc");
    const base = {
      description: "x service",
      category: "Internal Tools",
      environment: "production",
      accessType: "direct",
      requiredRole: "support_admin",
    };
    const res = await ctx.admin.post("/v1/services", {
      ...base,
      name: "LeadHub",
      serviceUrl: "https://leadhub.example.com",
      healthCheckUrl: "https://leadhub.example.com/healthz",
      status: "active",
    });
    id = res.json.service.id;
    await ctx.admin.post("/v1/services", { ...base, name: "NoUrl", status: "active" });
    await ctx.admin.post("/v1/services", {
      ...base,
      name: "Soon",
      serviceUrl: "https://soon.example.com",
      status: "coming_soon",
    });
  });
  afterAll(() => h?.teardown());

  it("checks only active services with a URL, preferring the health check URL", async () => {
    const s = await run();
    expect(s).toEqual({ checked: 1, changed: 1, failed: 0 });
    expect(probed).toEqual(["https://leadhub.example.com/healthz"]);
    const doc = await services(h.db).findOne({ _id: id });
    expect(doc).toMatchObject({ health: "online", lastLatencyMs: 120, healthFailures: 0 });
    expect(await healthChecks(h.db).countDocuments()).toBe(1);
  });

  it("goes offline after two failures, notifies and audits, then recovers", async () => {
    next = { ok: false, latencyMs: 10_000, error: "Timed out after 10000ms" };
    await run();
    expect((await services(h.db).findOne({ _id: id }))!.health).toBe("online");
    await run();
    expect((await services(h.db).findOne({ _id: id }))!.health).toBe("offline");

    const down = await notifications(h.db).findOne({ title: "LeadHub is offline" });
    expect(down).toMatchObject({ severity: "critical", type: "service_down" });
    const audit = await auditLogs(h.db).findOne(
      { action: "service.health_changed" },
      { sort: { createdAt: -1 } },
    );
    expect(audit).toMatchObject({ userName: "system", targetId: id });
    expect(audit!.details).toMatch(/online → offline/);

    next = { ok: true, latencyMs: 90, statusCode: 200 };
    await run();
    expect((await services(h.db).findOne({ _id: id }))!.health).toBe("online");
    expect(await notifications(h.db).findOne({ title: "LeadHub recovered" })).toMatchObject({
      severity: "info",
    });
  });

  it("skips services set to maintenance by hand", async () => {
    await ctx.admin.patch(`/v1/services/${id}/health`, { health: "maintenance" });
    probed.length = 0;
    expect((await run()).checked).toBe(0);
    expect(probed).toEqual([]);
    await ctx.admin.patch(`/v1/services/${id}/health`, { health: "online" });
  });

  it("reports 24h uptime and latency per service", async () => {
    const res = await ctx.admin.get("/v1/services/uptime");
    expect(res.status).toBe(200);
    const row = res.json.uptime.find((u: { serviceId: string }) => u.serviceId === id);
    // 4 samples: 2 ok (120, 90 ms), 2 failed.
    expect(row).toMatchObject({ checks: 4, uptime: 0.5, avgLatencyMs: 105 });
    expect(row.hourly.length).toBeGreaterThanOrEqual(1);
  });

  it("keeps uptime tenant-scoped", async () => {
    const other = await h.tenantWithAdmin("other");
    const res = await other.admin.get("/v1/services/uptime");
    expect(res.json.uptime).toEqual([]);
  });

  it("clears an optional URL with an empty string", async () => {
    const res = await ctx.admin.patch(`/v1/services/${id}`, { healthCheckUrl: "" });
    expect(res.status).toBe(200);
    expect(res.json.service.healthCheckUrl).toBeUndefined();
    expect(res.json.service.healthCheckedAt).toEqual(expect.any(String));
  });
});
