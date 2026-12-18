import { tenantPatchSchema } from "@techcatalyst/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { writeAudit } from "../audit";
import type { AppEnv, Services } from "../context";
import { tenants, toTenant } from "../data";
import { requireRole } from "../middleware/auth";
import { jsonBody, parse } from "../validate";

export function tenantRoutes({ db }: Services) {
  const app = new Hono<AppEnv>();

  app.get("/", (c) => c.json({ tenant: c.get("tenant") }));

  app.patch("/", requireRole("platform_admin"), async (c) => {
    const actor = c.get("user");
    const patch = parse(tenantPatchSchema, await jsonBody(c.req));
    if (patch.security && actor.role !== "super_admin") {
      throw new HTTPException(403, { message: "Only a Super Admin can change security policy" });
    }
    const tenantId = c.get("tenant").id;
    const $set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) $set[k] = v;
    const after = await tenants(db).findOneAndUpdate(
      { _id: tenantId },
      { $set },
      { returnDocument: "after" },
    );
    await writeAudit(db, {
      tenantId,
      actor: { id: actor.id, name: actor.fullName },
      action: "settings.updated",
      targetType: "settings",
      details: `Changed: ${Object.keys($set).join(", ")}`,
      ipAddress: c.get("clientIp"),
    });
    return c.json({ tenant: toTenant(after!) });
  });

  return app;
}
