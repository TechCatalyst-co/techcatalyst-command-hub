import { auditQuerySchema } from "@techcatalyst/shared";
import { Hono } from "hono";
import type { Filter } from "mongodb";
import { auditLogs, toAuditLog, type AuditDoc } from "../audit";
import type { AppEnv, Services } from "../context";
import { requireRole } from "../middleware/auth";
import { parse } from "../validate";

const encodeCursor = (d: AuditDoc) => `${d.createdAt.getTime()}_${d._id}`;
function decodeCursor(cursor: string): { at: Date; id: string } | null {
  const i = cursor.indexOf("_");
  const ms = Number(cursor.slice(0, i));
  if (i < 1 || !Number.isFinite(ms)) return null;
  return { at: new Date(ms), id: cursor.slice(i + 1) };
}

export function auditRoutes({ db }: Services) {
  return new Hono<AppEnv>().get("/", requireRole("support_admin"), async (c) => {
    const q = parse(auditQuerySchema, c.req.query());
    const filter: Filter<AuditDoc> = { tenantId: c.get("tenant").id };
    if (q.action) filter.action = q.action as AuditDoc["action"];
    if (q.userId) filter.userId = q.userId;
    const cur = q.cursor ? decodeCursor(q.cursor) : null;
    if (cur) {
      filter.$or = [{ createdAt: { $lt: cur.at } }, { createdAt: cur.at, _id: { $lt: cur.id } }];
    }
    const docs = await auditLogs(db)
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(q.limit + 1)
      .toArray();
    const page = docs.slice(0, q.limit);
    return c.json({
      logs: page.map(toAuditLog),
      nextCursor: docs.length > q.limit ? encodeCursor(page[page.length - 1]!) : null,
    });
  });
}
