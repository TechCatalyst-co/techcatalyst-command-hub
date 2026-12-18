import { createHmac, randomUUID } from "node:crypto";
import pino from "pino";
import { createApp } from "../app";
import { createAuth } from "../auth";
import { connectDatabase } from "../db";
import { tenants } from "../data";
import { ensureIndexes } from "../indexes";
import { memoryMailer } from "../mailer";
import { provisionTenant } from "../provision";

export const WEB = "https://commandcenter.techcatalyst.co";
export const PASSWORD = "correct horse battery staple";

const uri = process.env.MONGODB_TEST_URI;
if (!uri && process.env.CI) throw new Error("MONGODB_TEST_URI must be set in CI");
/** Integration tests need MongoDB (a replica set). Locally: see apps/api/README.md. */
export const hasMongo = Boolean(uri);

export async function setup() {
  const database = await connectDatabase({
    MONGODB_URI: uri!,
    MONGODB_DB: `cc_test_${randomUUID().slice(0, 8)}`,
  });
  await ensureIndexes(database.db);
  const logger = pino({ level: "silent" });
  const mailer = memoryMailer();
  const env = {
    NODE_ENV: "test" as const,
    API_URL: "http://api.test",
    BETTER_AUTH_SECRET: "test-secret-".padEnd(48, "x"),
    WEB_ORIGINS: [WEB],
  };
  const auth = createAuth({ env, db: database.db, client: database.client, mailer, logger });
  const services = { db: database.db, auth, mailer, logger, webUrl: WEB };
  const app = createApp({
    ...services,
    webOrigins: [WEB],
    clientIpHeader: "cf-connecting-ip",
    dbPing: database.ping,
  });

  /** A browser-like client with its own cookie jar. */
  let ipCounter = 0;
  /** Each client gets its own IP so rate limits behave like separate people. */
  function client(ip = `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`) {
    const jar = new Map<string, string>();
    async function call(method: string, path: string, body?: unknown) {
      const headers: Record<string, string> = { origin: WEB, "cf-connecting-ip": ip };
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (body !== undefined) headers["content-type"] = "application/json";
      const res = await app.request(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(";");
        const eq = pair!.indexOf("=");
        const k = pair!.slice(0, eq);
        const v = pair!.slice(eq + 1);
        if (v === "" || /max-age=0/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test helper returns loose JSON
      let json: any = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = text;
      }
      return { status: res.status, json };
    }
    return {
      jar,
      get: (p: string) => call("GET", p),
      post: (p: string, b?: unknown) => call("POST", p, b ?? {}),
      patch: (p: string, b: unknown) => call("PATCH", p, b),
      put: (p: string, b?: unknown) => call("PUT", p, b ?? {}),
      del: (p: string) => call("DELETE", p),
      signIn: (email: string, password = PASSWORD) =>
        call("POST", "/api/auth/sign-in/email", { email, password }),
    };
  }

  /** Pulls the set-password token out of the newest email to `to`. */
  function tokenFor(to: string): string {
    const mail = [...mailer.outbox].reverse().find((m) => m.to === to);
    const m = mail?.text.match(/token=([^&\s]+)/);
    if (!m) throw new Error(`No token email for ${to}`);
    return decodeURIComponent(m[1]!);
  }

  /** Accepts an invite by setting the password. */
  async function acceptInvite(email: string) {
    const res = await client().post("/api/auth/reset-password", {
      token: tokenFor(email),
      newPassword: PASSWORD,
    });
    if (res.status !== 200) throw new Error(`accept invite failed: ${JSON.stringify(res.json)}`);
  }

  /** Creates a tenant with an active Super Admin and returns a signed-in client. */
  async function tenantWithAdmin(slug = "techcatalyst", opts: { requireMfa?: boolean } = {}) {
    const email = `admin@${slug}.test`;
    const { tenantId } = await provisionTenant(services, {
      tenantName: slug,
      tenantSlug: slug,
      adminEmail: email,
      adminName: `Admin ${slug}`,
    });
    if (!opts.requireMfa) {
      await tenants(database.db).updateOne(
        { _id: tenantId },
        { $set: { "security.requireMfaForAdmins": false } },
      );
    }
    await acceptInvite(email);
    const admin = client();
    const res = await admin.signIn(email);
    if (res.status !== 200) throw new Error(`sign in failed: ${JSON.stringify(res.json)}`);
    return { tenantId, email, admin };
  }

  /** Invites a user as `inviter`, accepts, and signs them in. */
  async function member(inviter: ReturnType<typeof client>, email: string, role: string) {
    const res = await inviter.post("/v1/users", { email, fullName: email.split("@")[0], role });
    if (res.status !== 201)
      throw new Error(`invite failed: ${res.status} ${JSON.stringify(res.json)}`);
    await acceptInvite(email);
    const c = client();
    const s = await c.signIn(email);
    if (s.status !== 200) throw new Error(`member sign in failed: ${JSON.stringify(s.json)}`);
    return { id: res.json.user.id as string, c };
  }

  return {
    app,
    db: database.db,
    mailer,
    client,
    tokenFor,
    acceptInvite,
    tenantWithAdmin,
    member,
    async teardown() {
      await database.db.dropDatabase();
      await database.close();
    },
  };
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30s), for enrolling test authenticators. */
export function totp(secretBase32: string, at = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/=+$/, "").toUpperCase()) {
    bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  }
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = createHmac("sha1", bytes).update(counter).digest();
  const o = h[h.length - 1]! & 0xf;
  const code = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}
