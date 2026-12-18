import { z } from "zod";
import { parseServiceUrl } from "./url";

/**
 * Request validation schemas used by the API (authoritative) and forms in the
 * web app (for early feedback).
 */

export const userRoleSchema = z.enum([
  "super_admin",
  "platform_admin",
  "support_admin",
  "billing_admin",
  "read_only",
]);
export const serviceStatusSchema = z.enum(["active", "maintenance", "disabled", "coming_soon"]);
export const serviceEnvironmentSchema = z.enum(["production", "staging", "development"]);
export const serviceAccessTypeSchema = z.enum(["direct", "sso", "token", "admin_only"]);
export const healthStatusSchema = z.enum([
  "online",
  "degraded",
  "maintenance",
  "offline",
  "unknown",
]);

export const serviceUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => parseServiceUrl(v) !== null, {
    message: "Must be a full https:// address with no embedded credentials.",
  })
  .transform((v) => parseServiceUrl(v) as string);

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(2000),
  category: z.string().trim().min(1).max(80),
  serviceUrl: serviceUrlSchema.optional(),
  healthCheckUrl: serviceUrlSchema.optional(),
  iconKey: z.string().max(64).optional(),
  status: serviceStatusSchema,
  environment: serviceEnvironmentSchema,
  accessType: serviceAccessTypeSchema,
  requiredRole: userRoleSchema,
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  notes: z.string().max(4000).optional(),
});
export type ServiceInput = z.infer<typeof serviceInputSchema>;

export const servicePatchSchema = serviceInputSchema.partial().extend({
  health: healthStatusSchema.optional(),
  // An empty string clears the URL.
  serviceUrl: serviceUrlSchema.or(z.literal("")).optional(),
  healthCheckUrl: serviceUrlSchema.or(z.literal("")).optional(),
});
export type ServicePatch = z.infer<typeof servicePatchSchema>;

export const inviteUserSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  fullName: z.string().trim().min(1).max(120),
  role: userRoleSchema,
});
export type InviteUserInput = z.infer<typeof inviteUserSchema>;

/** Cursor pagination used by list endpoints (audit log, notifications). */
export const pageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(64).optional(),
});

export const userPatchSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    role: userRoleSchema,
    status: z.enum(["active", "suspended"]),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });
export type UserPatch = z.infer<typeof userPatchSchema>;

export const tenantPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    logoUrl: serviceUrlSchema.nullable(),
    security: z.object({ requireMfaForAdmins: z.boolean() }),
  })
  .partial();
export type TenantPatch = z.infer<typeof tenantPatchSchema>;

export const auditQuerySchema = pageQuerySchema.extend({
  action: z.string().max(64).optional(),
  userId: z.string().max(64).optional(),
});

/** Passwords: length over complexity (NIST 800-63B). */
export const PASSWORD_MIN_LENGTH = 12;
