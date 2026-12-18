import type {
  AppNotification,
  HealthStatus,
  Service,
  ServiceCategory,
  SsoConfiguration,
  Tenant,
  TenantSecurity,
} from "@techcatalyst/shared";
import type { Db } from "mongodb";

type Doc<T extends { id: string }, Dates extends keyof T = never> = Omit<T, "id" | Dates> & {
  _id: string;
} & { [K in Dates]: Date };

export type TenantDoc = Doc<Tenant, "createdAt"> & { security: TenantSecurity };
export type ServiceDoc = Doc<Omit<Service, "healthCheckedAt">, "createdAt" | "updatedAt"> & {
  healthCheckedAt?: Date;
  /** Consecutive failed automated checks; a service goes offline after two. */
  healthFailures?: number;
  archivedAt?: Date;
};
export type CategoryDoc = Doc<ServiceCategory, "createdAt">;
export type NotificationDoc = Omit<Doc<AppNotification, "createdAt">, "isRead"> & {
  /** Users who have read it; per-user read state. */
  readBy: string[];
};
/** Secrets are never stored here; they live in the platform's secret store. */
export type SsoConfigDoc = Doc<SsoConfiguration, "createdAt" | "updatedAt">;

export const tenants = (db: Db) => db.collection<TenantDoc>("tenants");
export const services = (db: Db) => db.collection<ServiceDoc>("services");
export const categories = (db: Db) => db.collection<CategoryDoc>("categories");
export const notifications = (db: Db) => db.collection<NotificationDoc>("notifications");
export const ssoConfigs = (db: Db) => db.collection<SsoConfigDoc>("ssoConfigs");

const iso = (d: Date | undefined) => (d ? d.toISOString() : undefined);

export function toTenant(d: TenantDoc): Tenant {
  const { _id, createdAt, ...rest } = d;
  return { ...rest, id: _id, createdAt: createdAt.toISOString() };
}

export function toService(d: ServiceDoc): Service {
  const {
    _id,
    createdAt,
    updatedAt,
    healthCheckedAt,
    healthFailures: _f,
    archivedAt: _a,
    ...rest
  } = d;
  return {
    ...rest,
    id: _id,
    healthCheckedAt: iso(healthCheckedAt),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

export function toCategory(d: CategoryDoc): ServiceCategory {
  const { _id, createdAt, ...rest } = d;
  return { ...rest, id: _id, createdAt: createdAt.toISOString() };
}

export function toNotification(d: NotificationDoc, userId: string): AppNotification {
  const { _id, createdAt, readBy, ...rest } = d;
  return { ...rest, id: _id, createdAt: createdAt.toISOString(), isRead: readBy.includes(userId) };
}

export function toSsoConfig(d: SsoConfigDoc): SsoConfiguration {
  const { _id, createdAt, updatedAt, ...rest } = d;
  return { ...rest, id: _id, createdAt: iso(createdAt)!, updatedAt: iso(updatedAt)! };
}

export const HEALTH_VALUES: HealthStatus[] = [
  "online",
  "degraded",
  "maintenance",
  "offline",
  "unknown",
];
