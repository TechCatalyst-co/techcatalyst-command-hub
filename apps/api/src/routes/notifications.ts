import { Hono } from "hono";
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
