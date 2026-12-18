import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isBlockedAddress, probe } from "./probe";

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fd00::1",
    "fe80::1",
    "::ffff:10.0.0.1",
    "::ffff:127.0.0.1",
    "64:ff9b::a00:1",
    "not-an-ip",
  ])("blocks %s", (ip) => expect(isBlockedAddress(ip)).toBe(true));

  it.each(["1.1.1.1", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:1.1.1.1"])(
    "allows %s",
    (ip) => expect(isBlockedAddress(ip)).toBe(false),
  );
});

describe("probe guards", () => {
  it("refuses http, credentials and internal targets", async () => {
    expect((await probe("http://example.com")).error).toMatch(/https/);
    expect((await probe("https://u:p@example.com")).error).toMatch(/credentials/);
    expect((await probe("https://127.0.0.1/")).error).toBe("Blocked address");
    expect((await probe("https://[::1]/")).error).toBe("Blocked address");
    expect((await probe("https://169.254.169.254/latest/meta-data")).error).toBe("Blocked address");
    // A hostname that resolves to loopback is blocked at connect time.
    const r = await probe("https://localhost/");
    expect(r.ok).toBe(false);
    expect(r.error).toBe("Blocked address");
  });
});

describe("probe against a local server", () => {
  let server: http.Server;
  let base: string;
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === "/down") return void res.writeHead(503).end();
      if (req.url === "/login") return void res.writeHead(401).end();
      if (req.url === "/moved") return void res.writeHead(302, { location: "/" }).end();
      if (req.url === "/hang") return; // never answers
      res.writeHead(200).end("ok");
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });
  const p = (path: string, timeoutMs?: number) =>
    probe(`${base}${path}`, { allowPrivate: true, timeoutMs });

  it("treats 2xx, 3xx and 4xx as up and 5xx as down", async () => {
    expect(await p("/")).toMatchObject({ ok: true, statusCode: 200 });
    expect(await p("/moved")).toMatchObject({ ok: true, statusCode: 302 });
    expect(await p("/login")).toMatchObject({ ok: true, statusCode: 401 });
    expect(await p("/down")).toMatchObject({ ok: false, statusCode: 503, error: "HTTP 503" });
  });

  it("times out", async () => {
    const r = await p("/hang", 200);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Timed out/);
  });
});
