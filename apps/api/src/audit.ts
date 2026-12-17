import type { AuditAction, AuditLog } from "@techcatalyst/shared";
import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";

export interface AuditDoc {
  _id: string;
  tenantId: string;
  userId?: string;
  userName?: string;
  action: AuditAction;
  targetType: AuditLog["targetType"];
  targetId?: string;
  targetLabel?: string;
  status: AuditLog["status"];
  ipAddress?: string;
  userAgent?: string;
  details?: string;
  createdAt: Date;
}

export const auditLogs = (db: Db) => db.collection<AuditDoc>("auditLogs");

export interface AuditEntry {
  tenantId: string;
  actor?: { id: string; name: string };
  action: AuditAction;
  targetType: AuditLog["targetType"];
  targetId?: string;
  targetLabel?: string;
  status?: AuditLog["status"];
  ipAddress?: string;
  userAgent?: string;
  details?: string;
}

/** Append-only: the API never updates or deletes audit entries. */
export async function writeAudit(db: Db, e: AuditEntry): Promise<void> {
  await auditLogs(db).insertOne({
    _id: randomUUID(),
    tenantId: e.tenantId,
    userId: e.actor?.id,
    userName: e.actor?.name ?? "system",
    action: e.action,
    targetType: e.targetType,
    targetId: e.targetId,
    targetLabel: e.targetLabel,
    status: e.status ?? "success",
    ipAddress: e.ipAddress,
    userAgent: e.userAgent,
    details: e.details?.slice(0, 500),
    createdAt: new Date(),
  });
}

export function toAuditLog(d: AuditDoc): AuditLog {
  return {
    id: d._id,
    tenantId: d.tenantId,
    userId: d.userId,
    userName: d.userName,
    action: d.action,
    targetType: d.targetType,
    targetId: d.targetId,
    targetLabel: d.targetLabel,
    status: d.status,
    ipAddress: d.ipAddress,
    details: d.details,
    createdAt: d.createdAt.toISOString(),
  };
}
