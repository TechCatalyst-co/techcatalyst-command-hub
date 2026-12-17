import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasMongo, setup, WEB } from "./test/harness";

describe.skipIf(!hasMongo)("api basics", () => {
  let h: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => {
    h = await setup();
  });
  afterAll(() => h?.teardown());

  it("serves liveness with security headers", async () => {
    const res = await h.app.request("/healthz");
    expect(res.status).toBe(200);
    expect(res.headers.get("strict-transport-security")).toContain("max-age=");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("reports readiness from the db", async () => {
    expect((await h.app.request("/readyz")).status).toBe(200);
  });

  it("allows CORS only for the web origin", async () => {
    const ok = await h.app.request("/v1/me", { headers: { origin: WEB } });
    expect(ok.headers.get("access-control-allow-origin")).toBe(WEB);
    expect(ok.headers.get("access-control-allow-credentials")).toBe("true");
    const bad = await h.app.request("/v1/me", { headers: { origin: "https://evil.example" } });
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects cross-origin writes", async () => {
    const res = await h.app.request("/v1/services", {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: "{}",
    });
    expect(res.status).toBe(403);
  });

  it("requires a session for /v1", async () => {
    expect((await h.client().get("/v1/me")).status).toBe(401);
  });

  it("returns JSON 404s", async () => {
    const res = await h.app.request("/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });
});
