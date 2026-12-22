import type { ServiceAccessChange } from "./store";
import {
  ROLE_RANK,
  canManageUser,
  serviceAccessBasis,
  type Profile,
  type Service,
  type ServiceAccessBasis,
  type UserRole,
} from "./types";

/** Highest first. Built from the role matrix, so a new role shows up by itself. */
export const ROLES = (Object.keys(ROLE_RANK) as UserRole[]).sort(
  (a, b) => ROLE_RANK[b] - ROLE_RANK[a],
);

/** Unsaved access changes: `userId:serviceId` to the wanted assignment. */
export type AccessDraft = ReadonlyMap<string, boolean>;

export const accessKey = (userId: string, serviceId: string) => `${userId}:${serviceId}`;

/** One user and service pair, with everything a row needs to render. */
export interface AccessCell {
  key: string;
  user: Profile;
  service: Service;
  basis: ServiceAccessBasis;
  /** An assignment is stored for this pair, whether or not the role lets it count. */
  saved: boolean;
  /** `saved` with the unsaved change applied. */
  wanted: boolean;
  /** The signed-in admin may flip this assignment. */
  editable: boolean;
}

export function accessCell(
  actor: Profile | null,
  user: Profile,
  service: Service,
  draft: AccessDraft,
): AccessCell {
  const key = accessKey(user.id, service.id);
  const basis = serviceAccessBasis(user, service);
  const saved = user.assignedServiceIds.includes(service.id);
  const usesAssignment = basis === "assigned" || basis === "unassigned";
  return {
    key,
    user,
    service,
    basis,
    saved,
    wanted: draft.get(key) ?? saved,
    // A leftover assignment the role blocks can still be cleaned up.
    editable: canManageUser(actor, user) && (usesAssignment || (saved && basis !== "role")),
  };
}

/** Whether the saved state lets the user reach the service. */
export const hasAccess = (basis: ServiceAccessBasis) => basis === "role" || basis === "assigned";

/** Copies the draft with some cells set, dropping entries that match what is saved. */
export function withAccess(draft: AccessDraft, cells: AccessCell[], grant: boolean): AccessDraft {
  const next = new Map(draft);
  for (const cell of cells) {
    if (cell.saved === grant) next.delete(cell.key);
    else next.set(cell.key, grant);
  }
  return next;
}

export interface PendingChange extends ServiceAccessChange {
  key: string;
  user: Profile;
  service: Service;
}

/** The draft entries that still differ from what is saved. */
export function pendingChanges(
  draft: AccessDraft,
  profiles: Profile[],
  services: Service[],
): PendingChange[] {
  const users = new Map(profiles.map((p) => [p.id, p]));
  const svcs = new Map(services.map((s) => [s.id, s]));
  return [...draft].flatMap(([key, grant]) => {
    const [userId, serviceId] = key.split(":");
    const user = users.get(userId);
    const service = svcs.get(serviceId);
    if (!user || !service || user.assignedServiceIds.includes(serviceId) === grant) return [];
    return [{ key, userId, serviceId, grant, user, service }];
  });
}
