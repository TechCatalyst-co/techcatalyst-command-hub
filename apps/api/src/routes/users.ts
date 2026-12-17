import {
  canAssignRole,
  canManageUser,
  inviteUserSchema,
  userPatchSchema,
  type Profile,
} from "@techcatalyst/shared";
import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { randomUUID } from "node:crypto";
import { writeAudit } from "../audit";
import type { AppEnv, Services } from "../context";
import { services } from "../data";
import { sendInvite } from "../invites";
import { requireRole } from "../middleware/auth";
import {
  findUserByEmail,
  loadProfile,
  serviceAccess,
  toObjectId,
  toProfile,
  users,
} from "../users";
import { jsonBody, parse } from "../validate";

export function userRoutes(deps: Services) {
  const { db, auth } = deps;
  const app = new Hono<AppEnv>();
  app.use(requireRole("platform_admin"));

  const meta = (c: { get: (k: "clientIp") => string | undefined }) => ({
    ipAddress: c.get("clientIp"),
  });

  async function target(tenantId: string, id: string): Promise<Profile> {
    const p = await loadProfile(db, id);
    if (!p || p.tenantId !== tenantId) throw new HTTPException(404, { message: "not_found" });
    return p;
  }

  app.get("/", async (c) => {
    const tenantId = c.get("tenant").id;
    const [docs, access] = await Promise.all([
      users(db).find({ tenantId }).sort({ name: 1 }).limit(1000).toArray(),
      serviceAccess(db).find({ tenantId }).toArray(),
    ]);
    const byUser = new Map<string, string[]>();
    for (const a of access) byUser.set(a.userId, [...(byUser.get(a.userId) ?? []), a.serviceId]);
    return c.json({ users: docs.map((d) => toProfile(d, byUser.get(d._id.toHexString()) ?? [])) });
  });

  app.post("/", async (c) => {
    const actor = c.get("user");
    const tenant = c.get("tenant");
    const input = parse(inviteUserSchema, await jsonBody(c.req));
    if (!canAssignRole(actor, input.role))
      throw new HTTPException(403, { message: "Cannot grant that role" });
    if (await findUserByEmail(db, input.email)) {
      throw new HTTPException(409, { message: "A user with that email already exists" });
    }
    const ctx = await auth.$context;
    const created = await ctx.internalAdapter.createUser(
      {
        email: input.email,
        name: input.fullName,
        emailVerified: false,
        tenantId: tenant.id,
        role: input.role,
        status: "invited",
      },
      { method: "admin" },
    );
    await sendInvite({
      ...deps,
      user: { id: created.id, email: input.email },
      inviterName: actor.fullName,
      tenantName: tenant.name,
    });
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: { id: actor.id, name: actor.fullName },
      action: "user.invited",
      targetType: "user",
      targetId: created.id,
      targetLabel: input.email,
      details: `Role: ${input.role}`,
      ...meta(c),
    });
    return c.json({ user: await loadProfile(db, created.id) }, 201);
  });

  app.post("/:id/resend-invite", async (c) => {
    const actor = c.get("user");
    const tenant = c.get("tenant");
    const t = await target(tenant.id, c.req.param("id"));
    if (t.status !== "invited") throw new HTTPException(409, { message: "User already activated" });
    await sendInvite({ ...deps, user: t, inviterName: actor.fullName, tenantName: tenant.name });
    return c.json({ ok: true });
  });

  app.patch("/:id", async (c) => {
    const actor = c.get("user");
    const tenantId = c.get("tenant").id;
    const t = await target(tenantId, c.req.param("id"));
    if (!canManageUser(actor, t))
      throw new HTTPException(403, { message: "Cannot modify this user" });
    const patch = parse(userPatchSchema, await jsonBody(c.req));
    if (patch.role && !canAssignRole(actor, patch.role)) {
      throw new HTTPException(403, { message: "Cannot grant that role" });
    }
    if (patch.status === "active" && t.status === "invited") {
      throw new HTTPException(409, { message: "Invited users activate by setting a password" });
    }

    const $set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.fullName) $set.name = patch.fullName;
    if (patch.role) $set.role = patch.role;
    if (patch.status) $set.status = patch.status;
    await users(db).updateOne({ _id: toObjectId(t.id)!, tenantId }, { $set });

    if (patch.status === "suspended") {
      const ctx = await auth.$context;
      await ctx.internalAdapter.deleteUserSessions(t.id);
    }

    const base = {
      tenantId,
      actor: { id: actor.id, name: actor.fullName },
      targetType: "user" as const,
      targetId: t.id,
      targetLabel: t.email,
      ...meta(c),
    };
    if (patch.role && patch.role !== t.role) {
      await writeAudit(db, {
        ...base,
        action: "user.role_changed",
        details: `${t.role} → ${patch.role}`,
      });
    }
    if (patch.status && patch.status !== t.status) {
      await writeAudit(db, {
        ...base,
        action: patch.status === "suspended" ? "user.deactivated" : "user.activated",
        status: patch.status === "suspended" ? "warning" : "success",
      });
    }
    if (patch.fullName && patch.fullName !== t.fullName) {
      await writeAudit(db, { ...base, action: "user.updated", details: "Name changed" });
    }
    return c.json({ user: await loadProfile(db, t.id) });
  });

  async function setAccess(c: Context<AppEnv>, grant: boolean) {
    const actor = c.get("user");
    const tenantId = c.get("tenant").id;
    const t = await target(tenantId, c.req.param("id") ?? "");
    if (!canManageUser(actor, t))
      throw new HTTPException(403, { message: "Cannot modify this user" });
    const serviceId = c.req.param("serviceId") ?? "";
    const svc = await services(db).findOne({ _id: serviceId, tenantId });
    if (!svc) throw new HTTPException(404, { message: "not_found" });
    if (grant) {
      await serviceAccess(db).updateOne(
        { tenantId, userId: t.id, serviceId },
        {
          $setOnInsert: {
            _id: randomUUID(),
            tenantId,
            userId: t.id,
            serviceId,
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
    } else {
      await serviceAccess(db).deleteOne({ tenantId, userId: t.id, serviceId });
    }
    await writeAudit(db, {
      tenantId,
      actor: { id: actor.id, name: actor.fullName },
      action: "permission.changed",
      targetType: "permission",
      targetId: t.id,
      targetLabel: t.email,
      details: `${grant ? "Granted" : "Revoked"} ${svc.name}`,
      ...meta(c),
    });
    return c.json({ user: await loadProfile(db, t.id) });
  }

  app.put("/:id/services/:serviceId", (c) => setAccess(c, true));
  app.delete("/:id/services/:serviceId", (c) => setAccess(c, false));

  return app;
}
