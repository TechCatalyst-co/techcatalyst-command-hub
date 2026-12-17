import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasMongo, setup } from "./test/harness";

const svc = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  description: `${name} service`,
  category: "Internal Tools",
  serviceUrl: `https://${name.toLowerCase()}.example.com`,
  status: "active",
  environment: "production",
  accessType: "direct",
  requiredRole: "support_admin",
  ...extra,
});

describe.skipIf(!hasMongo)("permissions and tenancy", () => {
  let h: Awaited<ReturnType<typeof setup>>;
  let ctx: Awaited<ReturnType<Awaited<ReturnType<typeof setup>>["tenantWithAdmin"]>>;
  beforeAll(async () => {
    h = await setup();
    ctx = await h.tenantWithAdmin("tc");
  });
  afterAll(() => h?.teardown());

  it("validates service input, including the launch URL", async () => {
    const bad = await ctx.admin.post(
      "/v1/services",
      svc("Bad", { serviceUrl: "javascript:alert(1)" }),
    );
    expect(bad.status).toBe(400);
    const ok = await ctx.admin.post("/v1/services", svc("LeadHub"));
    expect(ok.status).toBe(201);
    expect((await ctx.admin.post("/v1/services", svc("LeadHub"))).status).toBe(409);
  });

  it("enforces roles on every route", async () => {
    const support = await h.member(ctx.admin, "support@tc.test", "support_admin");
    expect((await support.c.get("/v1/services")).status).toBe(200);
    expect((await support.c.post("/v1/services", svc("Nope"))).status).toBe(403);
    expect((await support.c.get("/v1/users")).status).toBe(403);
    expect((await support.c.get("/v1/audit")).status).toBe(200);
    expect((await support.c.patch("/v1/tenant", { name: "Hacked" })).status).toBe(403);

    const reader = await h.member(ctx.admin, "reader@tc.test", "read_only");
    expect((await reader.c.get("/v1/audit")).status).toBe(403);
  });

  it("launches only with role and assignment, and audits both outcomes", async () => {
    const list = await ctx.admin.get("/v1/services");
    const leadhub = list.json.services.find((s: { name: string }) => s.name === "LeadHub");
    const support = await h.member(ctx.admin, "launcher@tc.test", "support_admin");

    const denied = await support.c.post(`/v1/services/${leadhub.id}/launch`);
    expect(denied.status).toBe(403);

    expect((await ctx.admin.put(`/v1/users/${support.id}/services/${leadhub.id}`)).status).toBe(
      200,
    );
    const ok = await support.c.post(`/v1/services/${leadhub.id}/launch`);
    expect(ok.json).toEqual({ url: "https://leadhub.example.com/" });

    const audit = await ctx.admin.get("/v1/audit?action=service.launched");
    const statuses = audit.json.logs.map((l: { status: string }) => l.status);
    expect(statuses).toEqual(expect.arrayContaining(["success", "failure"]));
  });

  it("prevents privilege escalation", async () => {
    const platform = await h.member(ctx.admin, "platform@tc.test", "platform_admin");
    expect(
      (
        await platform.c.post("/v1/users", {
          email: "boss@tc.test",
          fullName: "Boss",
          role: "super_admin",
        })
      ).status,
    ).toBe(403);
    const me = await ctx.admin.get("/v1/me");
    expect(
      (await platform.c.patch(`/v1/users/${me.json.user.id}`, { status: "suspended" })).status,
    ).toBe(403);
    expect(
      (await platform.c.patch(`/v1/users/${platform.id}`, { role: "super_admin" })).status,
    ).toBe(403);
    expect(
      (await platform.c.patch("/v1/tenant", { security: { requireMfaForAdmins: false } })).status,
    ).toBe(403);
  });

  it("cuts off suspended users immediately", async () => {
    const victim = await h.member(ctx.admin, "leaver@tc.test", "support_admin");
    expect((await victim.c.get("/v1/me")).status).toBe(200);
    expect((await ctx.admin.patch(`/v1/users/${victim.id}`, { status: "suspended" })).status).toBe(
      200,
    );
    expect((await victim.c.get("/v1/me")).status).toBe(401);
    expect((await h.client().signIn("leaver@tc.test")).status).toBe(401);
  });

  it("isolates tenants", async () => {
    const other = await h.tenantWithAdmin("other");
    const ours = (await ctx.admin.get("/v1/services")).json.services[0];
    expect((await other.admin.get("/v1/services")).json.services).toEqual([]);
    expect((await other.admin.patch(`/v1/services/${ours.id}`, { name: "Pwned" })).status).toBe(
      404,
    );
    expect((await other.admin.post(`/v1/services/${ours.id}/launch`)).status).toBe(404);
    const ourUsers = (await ctx.admin.get("/v1/users")).json.users;
    expect(
      (await other.admin.patch(`/v1/users/${ourUsers[0].id}`, { role: "read_only" })).status,
    ).toBe(404);
    const otherAudit = (await other.admin.get("/v1/audit")).json.logs;
    expect(otherAudit.every((l: { tenantId: string }) => l.tenantId === other.tenantId)).toBe(true);
  });

  it("paginates the audit log with a stable cursor", async () => {
    const first = await ctx.admin.get("/v1/audit?limit=3");
    expect(first.json.logs).toHaveLength(3);
    const second = await ctx.admin.get(
      `/v1/audit?limit=3&cursor=${encodeURIComponent(first.json.nextCursor)}`,
    );
    const ids = new Set([...first.json.logs, ...second.json.logs].map((l: { id: string }) => l.id));
    expect(ids.size).toBe(first.json.logs.length + second.json.logs.length);
  });

  it("creates alerts when a service goes down", async () => {
    const s = (await ctx.admin.get("/v1/services")).json.services[0];
    await ctx.admin.patch(`/v1/services/${s.id}/health`, { health: "offline" });
    const n = await ctx.admin.get("/v1/notifications");
    const alert = n.json.notifications.find((x: { type: string }) => x.type === "service_down");
    expect(alert).toMatchObject({ severity: "critical", isRead: false });
    await ctx.admin.post(`/v1/notifications/${alert.id}/read`);
    const after = await ctx.admin.get("/v1/notifications");
    expect(after.json.notifications.find((x: { id: string }) => x.id === alert.id).isRead).toBe(
      true,
    );
  });
});
