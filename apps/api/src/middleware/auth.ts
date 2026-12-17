import { DEFAULT_TENANT_SECURITY, hasRole, type UserRole } from "@techcatalyst/shared";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Services } from "../context";
import { tenants, toTenant } from "../data";
import { loadProfile } from "../users";

/** Paths an admin without MFA may still use, so they can enrol. */
const MFA_ENROLMENT_ALLOWED = new Set(["/v1/me"]);

/**
 * Resolves the session cookie to a user and tenant. Rejects inactive users and
 * enforces the tenant's MFA policy. Every /v1 route sits behind this.
 */
export function requireAuth({ auth, db }: Services) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) throw new HTTPException(401, { message: "unauthenticated" });

    const user = await loadProfile(db, session.user.id);
    if (!user || user.status !== "active" || !user.tenantId) {
      await auth.api.revokeSessions({ headers: c.req.raw.headers }).catch(() => undefined);
      throw new HTTPException(401, { message: "unauthenticated" });
    }

    const tenantDoc = await tenants(db).findOne({ _id: user.tenantId });
    if (!tenantDoc || tenantDoc.status !== "active") {
      throw new HTTPException(403, { message: "tenant_suspended" });
    }

    const security = tenantDoc.security ?? DEFAULT_TENANT_SECURITY;
    if (
      security.requireMfaForAdmins &&
      hasRole(user, "platform_admin") &&
      !user.twoFactorEnabled &&
      !MFA_ENROLMENT_ALLOWED.has(c.req.path)
    ) {
      throw new HTTPException(403, { message: "mfa_enrolment_required" });
    }

    c.set("user", user);
    c.set("tenant", toTenant(tenantDoc));
    c.set("sessionId", session.session.id);
    await next();
  });
}

export function requireRole(role: UserRole) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!hasRole(c.get("user"), role)) throw new HTTPException(403, { message: "forbidden" });
    await next();
  });
}
