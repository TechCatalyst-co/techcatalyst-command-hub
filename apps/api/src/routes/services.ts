import {
  canLaunchService,
  healthStatusSchema,
  parseServiceUrl,
  serviceInputSchema,
  servicePatchSchema,
} from "@techcatalyst/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { randomUUID } from "node:crypto";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { writeAudit } from "../audit";
import type { AppEnv, Services } from "../context";
import {
  categories,
  notifications,
  services,
  ssoConfigs,
  toCategory,
  toService,
  toSsoConfig,
} from "../data";
import { uptimeSummary } from "../health/uptime";
import { requireRole } from "../middleware/auth";
import { jsonBody, parse } from "../validate";

const isDuplicate = (e: unknown) => e instanceof MongoServerError && e.code === 11000;

export function serviceRoutes({ db }: Services) {
  const app = new Hono<AppEnv>();
  const actor = (c: { get: (k: "user") => AppEnv["Variables"]["user"] }) => {
    const u = c.get("user");
    return { id: u.id, name: u.fullName };
  };
  const meta = (c: {
    get: (k: "clientIp") => string | undefined;
    req: { header: (n: string) => string | undefined };
  }) => ({
    ipAddress: c.get("clientIp"),
    userAgent: c.req.header("user-agent")?.slice(0, 256),
  });

  async function getOwned(tenantId: string, id: string) {
    const doc = await services(db).findOne({ _id: id, tenantId, archivedAt: { $exists: false } });
    if (!doc) throw new HTTPException(404, { message: "not_found" });
    return doc;
  }

  app.get("/", async (c) => {
    const docs = await services(db)
      .find({ tenantId: c.get("tenant").id, archivedAt: { $exists: false } })
      .sort({ name: 1 })
      .limit(500)
      .toArray();
    return c.json({ services: docs.map(toService) });
  });

  app.get("/categories", async (c) => {
    const docs = await categories(db)
      .find({ tenantId: c.get("tenant").id })
      .sort({ sortOrder: 1 })
      .toArray();
    return c.json({ categories: docs.map(toCategory) });
  });

  app.get("/uptime", async (c) => {
    return c.json({ uptime: await uptimeSummary(db, c.get("tenant").id) });
  });

  app.get("/sso-configs", requireRole("platform_admin"), async (c) => {
    const docs = await ssoConfigs(db)
      .find({ tenantId: c.get("tenant").id })
      .toArray();
    return c.json({ ssoConfigs: docs.map(toSsoConfig) });
  });

  app.post("/", requireRole("platform_admin"), async (c) => {
    const input = parse(serviceInputSchema, await jsonBody(c.req));
    const now = new Date();
    const doc = {
      _id: `svc_${randomUUID()}`,
      tenantId: c.get("tenant").id,
      ...input,
      health: "unknown" as const,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await services(db).insertOne(doc);
    } catch (e) {
      if (isDuplicate(e))
        throw new HTTPException(409, { message: "A service with that name already exists" });
      throw e;
    }
    await writeAudit(db, {
      tenantId: doc.tenantId,
      actor: actor(c),
      action: "service.created",
      targetType: "service",
      targetId: doc._id,
      targetLabel: doc.name,
      ...meta(c),
    });
    await notifications(db).insertOne({
      _id: randomUUID(),
      tenantId: doc.tenantId,
      title: "New service onboarded",
      message: `${doc.name} was added to the registry.`,
      type: "service_added",
      severity: "info",
      readBy: [],
      createdAt: now,
    });
    return c.json({ service: toService(doc) }, 201);
  });

  app.patch("/:id", requireRole("platform_admin"), async (c) => {
    const tenantId = c.get("tenant").id;
    const before = await getOwned(tenantId, c.req.param("id"));
    const patch = parse(servicePatchSchema, await jsonBody(c.req));
    // Empty strings clear optional URLs.
    const set: Record<string, unknown> = { updatedAt: new Date() };
    const unset: Record<string, ""> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === "") unset[k] = "";
      else set[k] = v;
    }
    let after;
    try {
      after = await services(db).findOneAndUpdate(
        { _id: before._id, tenantId },
        Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set },
        { returnDocument: "after" },
      );
    } catch (e) {
      if (isDuplicate(e))
        throw new HTTPException(409, { message: "A service with that name already exists" });
      throw e;
    }
    const changed = Object.keys(patch).filter(
      (k) =>
        JSON.stringify(patch[k as keyof typeof patch]) !==
        JSON.stringify(before[k as keyof typeof before]),
    );
    await writeAudit(db, {
      tenantId,
      actor: actor(c),
      action:
        changed.length === 1 && changed[0] === "health"
          ? "service.health_changed"
          : "service.updated",
      targetType: "service",
      targetId: before._id,
      targetLabel: before.name,
      details: changed.length ? `Changed: ${changed.join(", ")}` : "No changes",
      ...meta(c),
    });
    if (
      patch.health &&
      patch.health !== before.health &&
      ["offline", "degraded"].includes(patch.health)
    ) {
      await notifications(db).insertOne({
        _id: randomUUID(),
        tenantId,
        title: `${before.name} is ${patch.health}`,
        message: `Health changed from ${before.health} to ${patch.health}.`,
        type: "service_down",
        severity: patch.health === "offline" ? "critical" : "warning",
        readBy: [],
        createdAt: new Date(),
      });
    }
    return c.json({ service: toService(after!) });
  });

  app.patch("/:id/health", requireRole("platform_admin"), async (c) => {
    const { health } = parse(z.object({ health: healthStatusSchema }), await jsonBody(c.req));
    const tenantId = c.get("tenant").id;
    const before = await getOwned(tenantId, c.req.param("id"));
    const after = await services(db).findOneAndUpdate(
      { _id: before._id, tenantId },
      { $set: { health, healthFailures: 0, healthCheckedAt: new Date(), updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (health !== before.health) {
      await writeAudit(db, {
        tenantId,
        actor: actor(c),
        action: "service.health_changed",
        targetType: "service",
        targetId: before._id,
        targetLabel: before.name,
        details: `${before.health} → ${health}`,
        ...meta(c),
      });
      if (health === "offline" || health === "degraded") {
        await notifications(db).insertOne({
          _id: randomUUID(),
          tenantId,
          title: `${before.name} is ${health}`,
          message: `Health changed from ${before.health} to ${health}.`,
          type: "service_down",
          severity: health === "offline" ? "critical" : "warning",
          readBy: [],
          createdAt: new Date(),
        });
      }
    }
    return c.json({ service: toService(after!) });
  });

  app.post("/:id/archive", requireRole("platform_admin"), async (c) => {
    const tenantId = c.get("tenant").id;
    const before = await getOwned(tenantId, c.req.param("id"));
    await services(db).updateOne(
      { _id: before._id, tenantId },
      { $set: { status: "disabled", updatedAt: new Date() } },
    );
    await writeAudit(db, {
      tenantId,
      actor: actor(c),
      action: "service.disabled",
      targetType: "service",
      targetId: before._id,
      targetLabel: before.name,
      ...meta(c),
    });
    return c.json({ ok: true });
  });

  app.post("/:id/launch", async (c) => {
    const tenantId = c.get("tenant").id;
    const user = c.get("user");
    const doc = await getOwned(tenantId, c.req.param("id"));
    const service = toService(doc);
    if (!canLaunchService(user, service)) {
      await writeAudit(db, {
        tenantId,
        actor: actor(c),
        action: "service.launched",
        targetType: "service",
        targetId: doc._id,
        targetLabel: doc.name,
        status: "failure",
        details: "Denied: insufficient permission",
        ...meta(c),
      });
      throw new HTTPException(403, { message: `You don't have access to ${doc.name}.` });
    }
    const url = parseServiceUrl(doc.serviceUrl);
    if (!url) throw new HTTPException(409, { message: `${doc.name} has no valid launch URL yet.` });
    await writeAudit(db, {
      tenantId,
      actor: actor(c),
      action: "service.launched",
      targetType: "service",
      targetId: doc._id,
      targetLabel: doc.name,
      ...meta(c),
    });
    return c.json({ url });
  });

  return app;
}
