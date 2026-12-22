// Core domain types for TechCatalyst Command Hub.
// Shared by the web app and the API so the two cannot drift.
// The API is the source of truth: every check here is re-run server-side
// before any read or write.

export type UserRole =
  "super_admin" | "platform_admin" | "support_admin" | "billing_admin" | "read_only";

export type UserStatus = "active" | "invited" | "suspended" | "disabled";

export type ServiceStatus = "active" | "maintenance" | "disabled" | "coming_soon";
export type ServiceEnvironment = "production" | "staging" | "development";
export type ServiceAccessType = "direct" | "sso" | "token" | "admin_only";
export type HealthStatus = "online" | "degraded" | "maintenance" | "offline" | "unknown";

export type SsoProvider = "oauth2" | "saml" | "jwt" | "magic_link" | "api_key" | "none";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  primaryColor: string;
  status: "active" | "suspended";
  createdAt: string;
  /** Tenant security policy, enforced by the API. */
  security?: TenantSecurity;
}

export interface TenantSecurity {
  /** Platform Admins and above must enrol TOTP before using the hub. */
  requireMfaForAdmins: boolean;
}

export const DEFAULT_TENANT_SECURITY: TenantSecurity = { requireMfaForAdmins: true };

export interface Profile {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt?: string;
  createdAt: string;
  assignedServiceIds: string[];
  twoFactorEnabled?: boolean;
  avatarSeed?: string;
}

export interface Service {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  category: string;
  serviceUrl?: string;
  /** Optional URL the health checker probes instead of serviceUrl, e.g. a /healthz endpoint. */
  healthCheckUrl?: string;
  iconKey?: string;
  status: ServiceStatus;
  health: HealthStatus;
  /** When health was last set, by the checker or by hand. */
  healthCheckedAt?: string;
  /** Response time of the most recent successful automated check. */
  lastLatencyMs?: number;
  environment: ServiceEnvironment;
  accessType: ServiceAccessType;
  requiredRole: UserRole;
  tags: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SsoConfiguration {
  id: string;
  tenantId: string;
  serviceId: string;
  providerType: SsoProvider;
  clientId?: string;
  redirectUrl?: string;
  metadataUrl?: string;
  tokenEndpoint?: string;
  status: "configured" | "pending" | "disabled";
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AuditAction =
  | "user.login"
  | "user.login_failed"
  | "user.logout"
  | "user.invited"
  | "user.role_changed"
  | "user.deactivated"
  | "user.activated"
  | "user.updated"
  | "user.password_reset"
  | "user.mfa_disabled"
  | "service.health_changed"
  | "service.launched"
  | "service.created"
  | "service.updated"
  | "service.disabled"
  | "permission.changed"
  | "settings.updated"
  | "sso.configured";

export interface AuditLog {
  id: string;
  tenantId: string;
  userId?: string;
  userName?: string;
  action: AuditAction;
  targetType: "user" | "service" | "permission" | "settings" | "sso" | "session";
  targetId?: string;
  targetLabel?: string;
  status: "success" | "warning" | "failure";
  ipAddress?: string;
  details?: string;
  createdAt: string;
}

export type NotificationType =
  "service_down" | "maintenance" | "access_change" | "service_added" | "billing" | "security";

export interface AppNotification {
  id: string;
  tenantId: string;
  title: string;
  message: string;
  type: NotificationType;
  severity: "info" | "warning" | "critical";
  isRead: boolean;
  createdAt: string;
}

/** Automated health check results for one service over the last 24 hours. */
export interface ServiceUptime {
  serviceId: string;
  checks: number;
  /** Share of successful checks, 0-1; null when there were no checks. */
  uptime: number | null;
  avgLatencyMs: number | null;
  /** One entry per hour that had checks, oldest first. */
  hourly: { hour: string; uptime: number }[];
}

export interface ServiceCategory {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt: string;
}

export interface AuthSession {
  user: Profile;
  tenant: Tenant;
  signedInAt: string;
}

// Role permission matrix. Enforced by the API; the UI uses it only to hide controls.
export const ROLE_RANK: Record<UserRole, number> = {
  super_admin: 100,
  platform_admin: 80,
  support_admin: 60,
  billing_admin: 50,
  read_only: 10,
};

export const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: "Super Admin",
  platform_admin: "Platform Admin",
  support_admin: "Support Admin",
  billing_admin: "Billing Admin",
  read_only: "Read Only",
};

export function hasRole(user: Profile | null, required: UserRole): boolean {
  if (!user) return false;
  return ROLE_RANK[user.role] >= ROLE_RANK[required];
}

export function canManageServices(user: Profile | null): boolean {
  return hasRole(user, "platform_admin");
}

export function canManageUsers(user: Profile | null): boolean {
  return hasRole(user, "platform_admin");
}

export function canManageSettings(user: Profile | null): boolean {
  return hasRole(user, "platform_admin");
}

export function canViewAuditLogs(user: Profile | null): boolean {
  return hasRole(user, "support_admin");
}

export function canLaunchService(user: Profile | null, service: Service): boolean {
  if (!user) return false;
  if (user.status !== "active") return false;
  if (service.status === "disabled" || service.status === "coming_soon") return false;
  if (service.accessType === "admin_only") return hasRole(user, "platform_admin");
  if (!hasRole(user, service.requiredRole)) return false;
  // Platform Admins and above reach every service; everyone else needs the
  // service assigned to them.
  return hasRole(user, "platform_admin") || user.assignedServiceIds.includes(service.id);
}

/**
 * Why a user can or can't reach a service, ignoring account and service status:
 * - `role`: the role reaches every service, no assignment needed
 * - `assigned` / `unassigned`: the per-user assignment decides
 * - `role_too_low` / `admin_only`: the role blocks it, even with an assignment
 */
export type ServiceAccessBasis = "role" | "assigned" | "unassigned" | "role_too_low" | "admin_only";

export function serviceAccessBasis(
  user: Pick<Profile, "role" | "assignedServiceIds">,
  service: Pick<Service, "id" | "accessType" | "requiredRole">,
): ServiceAccessBasis {
  const rank = ROLE_RANK[user.role];
  const isAdmin = rank >= ROLE_RANK.platform_admin;
  if (service.accessType === "admin_only") return isAdmin ? "role" : "admin_only";
  if (rank < ROLE_RANK[service.requiredRole]) return "role_too_low";
  if (isAdmin) return "role";
  return user.assignedServiceIds.includes(service.id) ? "assigned" : "unassigned";
}

/** Roles an actor may grant: never above their own, super_admin only by super_admin. */
export function canAssignRole(actor: Profile | null, role: UserRole): boolean {
  if (!actor || !hasRole(actor, "platform_admin")) return false;
  if (role === "super_admin") return actor.role === "super_admin";
  return ROLE_RANK[role] <= ROLE_RANK[actor.role];
}

/** Whether `actor` may modify `target` at all (role, status, access). */
export function canManageUser(
  actor: Profile | null,
  target: Pick<Profile, "id" | "role">,
): boolean {
  if (!actor || !canManageUsers(actor)) return false;
  if (actor.id === target.id) return false;
  if (target.role === "super_admin") return actor.role === "super_admin";
  return ROLE_RANK[target.role] <= ROLE_RANK[actor.role];
}

export const DEFAULT_CATEGORIES: { name: string; description: string }[] = [
  { name: "CRM Platforms", description: "Lead and customer management tools" },
  { name: "Hosting & Websites", description: "Hosting infrastructure and site admin" },
  { name: "Billing & Finance", description: "Invoicing, payments, financial ops" },
  { name: "Website Monitoring", description: "Uptime and health monitoring" },
  { name: "Booking Platforms", description: "Scheduling and reservations" },
  { name: "E-Commerce", description: "Storefronts and commerce operations" },
  { name: "Client Portals", description: "Client-facing portals" },
  { name: "Internal Tools", description: "Internal operations tooling" },
];
