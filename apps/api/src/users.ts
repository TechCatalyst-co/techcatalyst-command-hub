import type { Profile, UserRole, UserStatus } from "@techcatalyst/shared";
import { ObjectId, type Db } from "mongodb";

/** Shape of a document in Better Auth's `user` collection plus our fields. */
export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  createdAt: Date;
  updatedAt: Date;
  twoFactorEnabled?: boolean;
  tenantId: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt?: Date;
}

export const users = (db: Db) => db.collection<UserDoc>("user");
export const serviceAccess = (db: Db) =>
  db.collection<{
    _id: string;
    tenantId: string;
    userId: string;
    serviceId: string;
    createdAt: Date;
  }>("serviceAccess");

export function toObjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

export async function findUserById(db: Db, id: string) {
  const _id = toObjectId(id);
  return _id ? users(db).findOne({ _id }) : null;
}

export async function findUserByEmail(db: Db, email: string) {
  return users(db).findOne({ email: email.toLowerCase() });
}

export function toProfile(doc: UserDoc, assignedServiceIds: string[]): Profile {
  return {
    id: doc._id.toHexString(),
    tenantId: doc.tenantId,
    fullName: doc.name,
    email: doc.email,
    role: doc.role,
    status: doc.status,
    lastLoginAt: doc.lastLoginAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
    assignedServiceIds,
    twoFactorEnabled: Boolean(doc.twoFactorEnabled),
  };
}

export async function assignedServicesFor(
  db: Db,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const rows = await serviceAccess(db)
    .find({ tenantId, userId }, { projection: { serviceId: 1 } })
    .toArray();
  return rows.map((r) => r.serviceId);
}

export async function loadProfile(db: Db, id: string): Promise<Profile | null> {
  const doc = await findUserById(db, id);
  if (!doc) return null;
  return toProfile(doc, await assignedServicesFor(db, doc.tenantId, id));
}
