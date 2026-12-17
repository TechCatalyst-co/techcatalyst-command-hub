import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs } from "./audit";
import { hasMongo, PASSWORD, setup, totp } from "./test/harness";

describe.skipIf(!hasMongo)("authentication", () => {
  let h: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => {
    h = await setup();
  });
  afterAll(() => h?.teardown());

  it("onboards the first admin by invite and signs in", async () => {
    const { admin, email, tenantId } = await h.tenantWithAdmin("acme");
    const me = await admin.get("/v1/me");
    expect(me.status).toBe(200);
    expect(me.json.user).toMatchObject({ email, role: "super_admin", status: "active", tenantId });
    expect(me.json.tenant.slug).toBe("acme");
  });

  it("refuses to bootstrap a second super admin", async () => {
    await expect(h.tenantWithAdmin("acme")).rejects.toThrow(/already has a Super Admin/);
  });

  it("has no public sign-up", async () => {
    const res = await h.client().post("/api/auth/sign-up/email", {
      email: "intruder@evil.example",
      password: PASSWORD,
      name: "x",
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("does not let invited users sign in before setting a password", async () => {
    const { admin } = await h.tenantWithAdmin("pending");
    await admin.post("/v1/users", {
      email: "new@pending.test",
      fullName: "New",
      role: "read_only",
    });
    const res = await h.client().signIn("new@pending.test", "whatever-password-1");
    expect(res.status).toBe(401);
  });

  it("audits failed logins with the client IP and rate limits them", async () => {
    const { email, tenantId } = await h.tenantWithAdmin("ratelimit");
    const attacker = h.client("198.51.100.7");
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++)
      statuses.push((await attacker.signIn(email, "wrong-password-123")).status);
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses).toContain(429);
    const failed = await auditLogs(h.db).find({ tenantId, action: "user.login_failed" }).toArray();
    expect(failed.length).toBeGreaterThanOrEqual(5);
    expect(failed[0]!.ipAddress).toBe("198.51.100.7");
  });

  it("forces admins to enrol MFA, then requires a TOTP code at sign-in", async () => {
    const { admin, email } = await h.tenantWithAdmin("mfa", { requireMfa: true });
    expect((await admin.get("/v1/services")).json).toEqual({ error: "mfa_enrolment_required" });
    expect((await admin.get("/v1/me")).status).toBe(200);

    const enable = await admin.post("/api/auth/two-factor/enable", { password: PASSWORD });
    expect(enable.status).toBe(200);
    const secret = new URL(enable.json.totpURI).searchParams.get("secret")!;
    const verify = await admin.post("/api/auth/two-factor/verify-totp", { code: totp(secret) });
    expect(verify.status).toBe(200);
    expect((await admin.get("/v1/services")).status).toBe(200);

    const fresh = h.client("203.0.113.99");
    const first = await fresh.signIn(email);
    expect(first.json.twoFactorRedirect).toBe(true);
    expect((await fresh.get("/v1/me")).status).toBe(401);
    expect((await fresh.post("/api/auth/two-factor/verify-totp", { code: "000000" })).status).toBe(
      401,
    );
    const ok = await fresh.post("/api/auth/two-factor/verify-totp", { code: totp(secret) });
    expect(ok.status).toBe(200);
    expect((await fresh.get("/v1/me")).status).toBe(200);
  });

  it("emails a reset link and does not reveal unknown accounts", async () => {
    const { email } = await h.tenantWithAdmin("reset");
    const c = h.client("203.0.113.50");
    const known = await c.post("/api/auth/request-password-reset", { email });
    const unknown = await c.post("/api/auth/request-password-reset", {
      email: "nobody@reset.test",
    });
    expect(known.status).toBe(200);
    expect(unknown.json).toEqual(known.json);
    const reset = await c.post("/api/auth/reset-password", {
      token: h.tokenFor(email),
      newPassword: "a brand new long password",
    });
    expect(reset.status).toBe(200);
    expect((await c.signIn(email, "a brand new long password")).status).toBe(200);
  });

  it("rejects short passwords", async () => {
    const { admin } = await h.tenantWithAdmin("shortpw");
    await admin.post("/v1/users", {
      email: "short@shortpw.test",
      fullName: "S",
      role: "read_only",
    });
    const res = await h
      .client()
      .post("/api/auth/reset-password", {
        token: h.tokenFor("short@shortpw.test"),
        newPassword: "short",
      });
    expect(res.status).toBe(400);
  });
});
