import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { writeAudit } from "../audit";
import { requireRole } from "../middleware/auth";
import { jsonBody, parse } from "../validate";
import type { AppEnv, Services } from "../context";
import { notifications, toNotification } from "../data";

export function notificationRoutes({ db }: Services) {
  const app = new Hono<AppEnv>();

  app.get("/", async (c) => {
    const userId = c.get("user").id;
    const docs = await notifications(db)
      .find({ tenantId: c.get("tenant").id })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return c.json({ notifications: docs.map((d) => toNotification(d, userId)) });
  });

  const publishSchema = z.object({
    title: z.string().trim().min(1).max(140),
    message: z.string().trim().min(1).max(2000),
    type: z.enum([
      "service_down",
      "maintenance",
      "access_change",
      "service_added",
      "billing",
      "security",
    ]),
    severity: z.enum(["info", "warning", "critical"]),
  });

  app.post("/", requireRole("platform_admin"), async (c) => {
    const input = parse(publishSchema, await jsonBody(c.req));
    const tenantId = c.get("tenant").id;
    const user = c.get("user");
    const doc = { _id: randomUUID(), tenantId, ...input, readBy: [], createdAt: new Date() };
    await notifications(db).insertOne(doc);
    await writeAudit(db, {
      tenantId,
      actor: { id: user.id, name: user.fullName },
      action: "settings.updated",
      targetType: "settings",
      details: `Published notification: ${input.title}`,
      ipAddress: c.get("clientIp"),
    });
    return c.json({ notification: toNotification(doc, user.id) }, 201);
  });

  app.post("/:id/read", async (c) => {
    await notifications(db).updateOne(
      { _id: c.req.param("id"), tenantId: c.get("tenant").id },
      { $addToSet: { readBy: c.get("user").id } },
    );
    return c.json({ ok: true });
  });

  app.post("/read-all", async (c) => {
    await notifications(db).updateMany(
      { tenantId: c.get("tenant").id },
      { $addToSet: { readBy: c.get("user").id } },
    );
    return c.json({ ok: true });
  });

  return app;
}
