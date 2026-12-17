// Core domain types for TechCatalyst Command Hub.
// SECURITY NOTE: These shapes mirror the suggested DB schema.
// When wiring Lovable Cloud, replace the in-memory store with Supabase
// queries and enforce all permissions server-side via RLS + has_role().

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
}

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
  avatarSeed?: string;
}

export interface Service {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  category: string;
  serviceUrl?: string;
  iconKey?: string;
  status: ServiceStatus;
  health: HealthStatus;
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

// Role permission matrix — mirror this in DB policies when wiring Cloud.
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
  return hasRole(user, service.requiredRole);
}
