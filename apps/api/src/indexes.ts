import type { Db, IndexDescription } from "mongodb";

/**
 * Collections and their indexes. Every tenant-owned collection leads its
 * indexes with `tenantId` because every query is scoped by tenant.
 */
export const COLLECTION_INDEXES: Record<string, IndexDescription[]> = {
  tenants: [{ key: { slug: 1 }, unique: true }],
  // Better Auth owns `user` (and creates its own email index); these add tenant lookups.
  user: [{ key: { tenantId: 1, name: 1 } }, { key: { tenantId: 1, status: 1 } }],
  categories: [{ key: { tenantId: 1, sortOrder: 1 } }],
  services: [
    { key: { tenantId: 1, name: 1 }, unique: true },
    { key: { tenantId: 1, category: 1 } },
    { key: { tenantId: 1, status: 1 } },
  ],
  serviceAccess: [
    { key: { tenantId: 1, userId: 1, serviceId: 1 }, unique: true },
    { key: { tenantId: 1, serviceId: 1 } },
  ],
  ssoConfigs: [{ key: { tenantId: 1, serviceId: 1 }, unique: true }],
  auditLogs: [
    { key: { tenantId: 1, createdAt: -1, _id: -1 } },
    { key: { tenantId: 1, action: 1, createdAt: -1 } },
    { key: { tenantId: 1, userId: 1, createdAt: -1 } },
  ],
  notifications: [{ key: { tenantId: 1, createdAt: -1 } }],
  // Time-series secondary index for the per-tenant uptime summary.
  healthChecks: [{ key: { "meta.tenantId": 1, checkedAt: -1 } }],
};

/** Time-series collection for uptime/latency samples from the health worker. */
const HEALTH_CHECKS = "healthChecks";
const HEALTH_RETENTION_SECONDS = 60 * 60 * 24 * 90; // 90 days

export async function ensureIndexes(db: Db): Promise<void> {
  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name),
  );

  if (!existing.has(HEALTH_CHECKS)) {
    await db.createCollection(HEALTH_CHECKS, {
      timeseries: { timeField: "checkedAt", metaField: "meta", granularity: "minutes" },
      expireAfterSeconds: HEALTH_RETENTION_SECONDS,
    });
  }

  for (const [name, indexes] of Object.entries(COLLECTION_INDEXES)) {
    if (indexes.length) await db.collection(name).createIndexes(indexes);
  }
}
