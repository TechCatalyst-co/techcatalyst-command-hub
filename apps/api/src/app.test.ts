import pino from "pino";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";

const WEB = "https://commandcenter.techcatalyst.co";
const make = (dbUp = true) =>
  createApp({ webOrigins: [WEB], logger: pino({ level: "silent" }), dbPing: async () => dbUp });

describe("api app", () => {
  it("serves liveness with security headers", async () => {
    const res = await make().request("/healthz");
    expect(res.status).toBe(200);
    expect(res.headers.get("strict-transport-security")).toContain("max-age=");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("reports readiness from the db ping", async () => {
    expect((await make(true).request("/readyz")).status).toBe(200);
    expect((await make(false).request("/readyz")).status).toBe(503);
  });

  it("allows CORS only for the web origin", async () => {
    const ok = await make().request("/v1/", { headers: { origin: WEB } });
    expect(ok.headers.get("access-control-allow-origin")).toBe(WEB);
    expect(ok.headers.get("access-control-allow-credentials")).toBe("true");

    const bad = await make().request("/v1/", { headers: { origin: "https://evil.example" } });
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects cross-origin writes", async () => {
    const res = await make().request("/v1/anything", {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: "{}",
    });
    expect(res.status).toBe(403);
  });

  it("returns JSON 404s", async () => {
    const res = await make().request("/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });
});
