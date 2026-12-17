/**
 * In-memory data store + auth context for the Command Hub MVP.
 *
 * SECURITY NOTE — when wiring Lovable Cloud:
 *  - Replace this provider with Supabase auth + queries.
 *  - Store roles in a `user_roles` table (NOT on profiles).
 *  - Enforce all role checks server-side via RLS using has_role().
 *  - Never return SSO secrets to the client; this store only holds placeholders.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  AUDIT_LOGS,
  CATEGORIES,
  NOTIFICATIONS,
  PROFILES,
  SERVICES,
  SSO_CONFIGS,
  TENANT,
} from "./seed";
import type {
  AppNotification,
  AuditAction,
  AuditLog,
  Profile,
  Service,
  ServiceCategory,
  SsoConfiguration,
  Tenant,
  UserRole,
} from "./types";
import { canLaunchService } from "./types";
import { parseServiceUrl } from "./security";

interface StoreState {
  tenant: Tenant;
  currentUser: Profile | null;
  profiles: Profile[];
  services: Service[];
  ssoConfigs: SsoConfiguration[];
  categories: ServiceCategory[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
}

interface StoreActions {
  signIn: (email: string, _password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => void;
  /** Checks permission + URL safety, records the launch, opens the service. */
  launchService: (serviceId: string) => { ok: boolean; error?: string };
  addService: (svc: Omit<Service, "id" | "tenantId" | "createdAt" | "updatedAt">) => Service;
  updateService: (id: string, patch: Partial<Service>) => void;
  archiveService: (id: string) => void;
  setServiceHealth: (id: string, health: Service["health"]) => void;
  inviteUser: (email: string, fullName: string, role: UserRole) => void;
  updateUser: (id: string, patch: Partial<Profile>) => void;
  toggleUserStatus: (id: string) => void;
  toggleServiceAccess: (userId: string, serviceId: string) => void;
  markNotificationRead: (id: string) => void;
  addNotification: (n: Omit<AppNotification, "id" | "tenantId" | "createdAt" | "isRead">) => void;
  logAudit: (entry: {
    action: AuditAction;
    targetType: AuditLog["targetType"];
    targetId?: string;
    targetLabel?: string;
    status?: AuditLog["status"];
    details?: string;
  }) => void;
}

type Store = StoreState & StoreActions;

const StoreContext = createContext<Store | null>(null);

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [tenant] = useState<Tenant>(TENANT);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>(PROFILES);
  const [services, setServices] = useState<Service[]>(SERVICES);
  const [ssoConfigs, _setSsoConfigs] = useState<SsoConfiguration[]>(SSO_CONFIGS);
  const [categories] = useState<ServiceCategory[]>(CATEGORIES);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(AUDIT_LOGS);
  const [notifications, setNotifications] = useState<AppNotification[]>(NOTIFICATIONS);

  const logAudit: StoreActions["logAudit"] = useCallback(
    (entry) => {
      setAuditLogs((logs) => [
        {
          id: uid("log"),
          tenantId: tenant.id,
          userId: currentUser?.id,
          userName: currentUser?.fullName ?? "system",
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId,
          targetLabel: entry.targetLabel,
          status: entry.status ?? "success",
          ipAddress: "192.0.2.10",
          details: entry.details,
          createdAt: now(),
        },
        ...logs,
      ]);
    },
    [currentUser, tenant.id],
  );

  const signIn: StoreActions["signIn"] = useCallback(
    async (email, _password) => {
      // Demo auth: any seeded email logs in. In production, validate against Supabase.
      const user = profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
      if (!user) {
        setAuditLogs((logs) => [
          {
            id: uid("log"),
            tenantId: tenant.id,
            userName: email,
            action: "user.login_failed",
            targetType: "session",
            status: "failure",
            ipAddress: "192.0.2.10",
            details: "Unknown email",
            createdAt: now(),
          },
          ...logs,
        ]);
        return { ok: false, error: "No account matches that email." };
      }
      if (user.status === "suspended" || user.status === "disabled") {
        return { ok: false, error: "This account is currently disabled." };
      }
      const updated: Profile = { ...user, status: "active", lastLoginAt: now() };
      setProfiles((ps) => ps.map((p) => (p.id === user.id ? updated : p)));
      setCurrentUser(updated);
      setAuditLogs((logs) => [
        {
          id: uid("log"),
          tenantId: tenant.id,
          userId: updated.id,
          userName: updated.fullName,
          action: "user.login",
          targetType: "session",
          status: "success",
          ipAddress: "192.0.2.10",
          createdAt: now(),
        },
        ...logs,
      ]);
      return { ok: true };
    },
    [profiles, tenant.id],
  );

  const signOut: StoreActions["signOut"] = useCallback(() => {
    if (currentUser) {
      setAuditLogs((logs) => [
        {
          id: uid("log"),
          tenantId: tenant.id,
          userId: currentUser.id,
          userName: currentUser.fullName,
          action: "user.logout",
          targetType: "session",
          status: "success",
          createdAt: now(),
        },
        ...logs,
      ]);
    }
    setCurrentUser(null);
  }, [currentUser, tenant.id]);

  const launchService: StoreActions["launchService"] = useCallback(
    (serviceId) => {
      const svc = services.find((s) => s.id === serviceId);
      if (!svc) return { ok: false, error: "Service not found." };
      if (!canLaunchService(currentUser, svc)) {
        logAudit({
          action: "service.launched",
          targetType: "service",
          targetId: svc.id,
          targetLabel: svc.name,
          status: "failure",
          details: "Denied: insufficient permission",
        });
        return { ok: false, error: `You don't have access to ${svc.name}.` };
      }
      const url = parseServiceUrl(svc.serviceUrl);
      if (!url) return { ok: false, error: `${svc.name} has no valid launch URL yet.` };
      logAudit({
        action: "service.launched",
        targetType: "service",
        targetId: svc.id,
        targetLabel: svc.name,
      });
      window.open(url, "_blank", "noopener,noreferrer");
      return { ok: true };
    },
    [currentUser, logAudit, services],
  );

  const addService: StoreActions["addService"] = useCallback(
    (svc) => {
      const created: Service = {
        ...svc,
        serviceUrl: parseServiceUrl(svc.serviceUrl) ?? undefined,
        id: uid("svc"),
        tenantId: tenant.id,
        createdAt: now(),
        updatedAt: now(),
      };
      setServices((s) => [created, ...s]);
      logAudit({
        action: "service.created",
        targetType: "service",
        targetId: created.id,
        targetLabel: created.name,
      });
      return created;
    },
    [logAudit, tenant.id],
  );

  const updateService: StoreActions["updateService"] = useCallback(
    (id, patch) => {
      const safePatch =
        "serviceUrl" in patch
          ? { ...patch, serviceUrl: parseServiceUrl(patch.serviceUrl) ?? undefined }
          : patch;
      setServices((s) =>
        s.map((svc) => (svc.id === id ? { ...svc, ...safePatch, updatedAt: now() } : svc)),
      );
      const target = services.find((s) => s.id === id);
      logAudit({
        action: "service.updated",
        targetType: "service",
        targetId: id,
        targetLabel: target?.name,
      });
    },
    [logAudit, services],
  );

  const archiveService: StoreActions["archiveService"] = useCallback(
    (id) => {
      const target = services.find((s) => s.id === id);
      setServices((s) =>
        s.map((svc) => (svc.id === id ? { ...svc, status: "disabled", updatedAt: now() } : svc)),
      );
      logAudit({
        action: "service.disabled",
        targetType: "service",
        targetId: id,
        targetLabel: target?.name,
      });
    },
    [logAudit, services],
  );

  const setServiceHealth: StoreActions["setServiceHealth"] = useCallback((id, health) => {
    setServices((s) =>
      s.map((svc) => (svc.id === id ? { ...svc, health, updatedAt: now() } : svc)),
    );
  }, []);

  const inviteUser: StoreActions["inviteUser"] = useCallback(
    (email, fullName, role) => {
      const created: Profile = {
        id: uid("user"),
        tenantId: tenant.id,
        email,
        fullName,
        role,
        status: "invited",
        createdAt: now(),
        assignedServiceIds: [],
        avatarSeed: email,
      };
      setProfiles((ps) => [...ps, created]);
      logAudit({
        action: "user.invited",
        targetType: "user",
        targetId: created.id,
        targetLabel: email,
      });
    },
    [logAudit, tenant.id],
  );

  const updateUser: StoreActions["updateUser"] = useCallback(
    (id, patch) => {
      const before = profiles.find((p) => p.id === id);
      setProfiles((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      if (patch.role && before && patch.role !== before.role) {
        logAudit({
          action: "user.role_changed",
          targetType: "user",
          targetId: id,
          targetLabel: before.email,
          details: `${before.role} → ${patch.role}`,
        });
      }
    },
    [logAudit, profiles],
  );

  const toggleUserStatus: StoreActions["toggleUserStatus"] = useCallback(
    (id) => {
      setProfiles((ps) =>
        ps.map((p) =>
          p.id === id ? { ...p, status: p.status === "active" ? "suspended" : "active" } : p,
        ),
      );
      const target = profiles.find((p) => p.id === id);
      logAudit({
        action: "user.deactivated",
        targetType: "user",
        targetId: id,
        targetLabel: target?.email,
      });
    },
    [logAudit, profiles],
  );

  const toggleServiceAccess: StoreActions["toggleServiceAccess"] = useCallback(
    (userId, serviceId) => {
      setProfiles((ps) =>
        ps.map((p) => {
          if (p.id !== userId) return p;
          const has = p.assignedServiceIds.includes(serviceId);
          return {
            ...p,
            assignedServiceIds: has
              ? p.assignedServiceIds.filter((s) => s !== serviceId)
              : [...p.assignedServiceIds, serviceId],
          };
        }),
      );
      logAudit({
        action: "permission.changed",
        targetType: "permission",
        targetId: userId,
        targetLabel: `service ${serviceId}`,
      });
    },
    [logAudit],
  );

  const markNotificationRead: StoreActions["markNotificationRead"] = useCallback((id) => {
    setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const addNotification: StoreActions["addNotification"] = useCallback(
    (n) => {
      setNotifications((ns) => [
        {
          ...n,
          id: uid("n"),
          tenantId: tenant.id,
          isRead: false,
          createdAt: now(),
        },
        ...ns,
      ]);
    },
    [tenant.id],
  );

  const value = useMemo<Store>(
    () => ({
      tenant,
      currentUser,
      profiles,
      services,
      ssoConfigs,
      categories,
      auditLogs,
      notifications,
      signIn,
      signOut,
      launchService,
      addService,
      updateService,
      archiveService,
      setServiceHealth,
      inviteUser,
      updateUser,
      toggleUserStatus,
      toggleServiceAccess,
      markNotificationRead,
      addNotification,
      logAudit,
    }),
    [
      tenant,
      currentUser,
      profiles,
      services,
      ssoConfigs,
      categories,
      auditLogs,
      notifications,
      signIn,
      signOut,
      launchService,
      addService,
      updateService,
      archiveService,
      setServiceHealth,
      inviteUser,
      updateUser,
      toggleUserStatus,
      toggleServiceAccess,
      markNotificationRead,
      addNotification,
      logAudit,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
