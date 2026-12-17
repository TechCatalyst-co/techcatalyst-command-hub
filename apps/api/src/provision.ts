import { DEFAULT_CATEGORIES, DEFAULT_TENANT_SECURITY } from "@techcatalyst/shared";
import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { writeAudit } from "./audit";
import type { Auth } from "./auth";
import { categories, tenants } from "./data";
import { sendInvite } from "./invites";
import type { Mailer } from "./mailer";
import { findUserByEmail, users } from "./users";

export interface ProvisionInput {
  tenantName: string;
  tenantSlug: string;
  adminEmail: string;
  adminName: string;
}

/**
 * First-run setup: creates the tenant (with default categories and security
 * policy) and invites its first Super Admin. Refuses to run once the tenant
 * already has a Super Admin, so it can't be used to mint new admins later.
 */
export async function provisionTenant(
  deps: { db: Db; auth: Auth; mailer: Mailer; webUrl: string },
  input: ProvisionInput,
): Promise<{ tenantId: string; userId: string }> {
  const { db, auth } = deps;
  const now = new Date();
  const email = input.adminEmail.toLowerCase();

  let tenant = await tenants(db).findOne({ slug: input.tenantSlug });
  if (!tenant) {
    tenant = {
      _id: `tenant_${randomUUID()}`,
      name: input.tenantName,
      slug: input.tenantSlug,
      primaryColor: "#1e4290",
      status: "active",
      security: DEFAULT_TENANT_SECURITY,
      createdAt: now,
    };
    await tenants(db).insertOne(tenant);
    await categories(db).insertMany(
      DEFAULT_CATEGORIES.map((c, i) => ({
        _id: `cat_${randomUUID()}`,
        tenantId: tenant!._id,
        name: c.name,
        description: c.description,
        sortOrder: i + 1,
        createdAt: now,
      })),
    );
  }

  if (await users(db).findOne({ tenantId: tenant._id, role: "super_admin" })) {
    throw new Error(
      `Tenant "${tenant.slug}" already has a Super Admin; invite more users from the app.`,
    );
  }
  if (await findUserByEmail(db, email))
    throw new Error(`A user with email ${email} already exists.`);

  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    {
      email,
      name: input.adminName,
      emailVerified: false,
      tenantId: tenant._id,
      role: "super_admin",
      status: "invited",
    },
    { method: "admin" },
  );
  await sendInvite({
    ...deps,
    user: { id: user.id, email },
    inviterName: "TechCatalyst",
    tenantName: tenant.name,
  });
  await writeAudit(db, {
    tenantId: tenant._id,
    action: "user.invited",
    targetType: "user",
    targetId: user.id,
    targetLabel: email,
    details: "First Super Admin (bootstrap)",
  });
  return { tenantId: tenant._id, userId: user.id };
}
