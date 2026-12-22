/**
 * App data provider backed by the Command Hub API.
 *
 * The API is authoritative for authentication, permissions and tenancy; this
 * provider only caches what the signed-in user may see and exposes actions
 * that call the API. Role checks here are for showing/hiding controls.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { api, ApiError } from "./api";
import { authClient } from "./auth-client";
import {
  canManageServices,
  canManageUsers,
  canViewAuditLogs,
  type AppNotification,
  type AuditLog,
  type HealthStatus,
  type NotificationType,
  type Profile,
  type Service,
  type ServiceCategory,
  type ServiceInput,
  type ServicePatch,
  type SsoConfiguration,
  type Tenant,
  type TenantPatch,
  type UserPatch,
  type UserRole,
} from "./types";

export type SessionState = "loading" | "signed_out" | "mfa_enrolment_required" | "ready";

export type SignInResult =
  { ok: true } | { ok: false; error: string } | { ok: false; twoFactor: true; error?: undefined };

export interface ServiceAccessChange {
  userId: string;
  serviceId: string;
  grant: boolean;
}

/** Access changes are one request each; this many run at a time. */
const ACCESS_SAVE_CONCURRENCY = 6;

interface StoreState {
  session: SessionState;
  tenant: Tenant | null;
  currentUser: Profile | null;
  profiles: Profile[];
  services: Service[];
  ssoConfigs: SsoConfiguration[];
  categories: ServiceCategory[];
  auditLogs: AuditLog[];
  auditCursor: string | null;
  notifications: AppNotification[];
}

interface StoreActions {
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  verifyTotp: (code: string, trustDevice: boolean) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  /** Checks permission server-side, records the launch, opens the service. */
  launchService: (serviceId: string) => Promise<boolean>;
  addService: (svc: ServiceInput) => Promise<Service | null>;
  updateService: (id: string, patch: ServicePatch) => Promise<boolean>;
  archiveService: (id: string) => Promise<boolean>;
  setServiceHealth: (id: string, health: HealthStatus) => Promise<boolean>;
  inviteUser: (email: string, fullName: string, role: UserRole) => Promise<boolean>;
  resendInvite: (id: string) => Promise<boolean>;
  updateUser: (id: string, patch: UserPatch) => Promise<boolean>;
  toggleUserStatus: (id: string) => Promise<boolean>;
  /** Saves a batch of access changes and returns the ones that failed. */
  saveServiceAccess: (changes: ServiceAccessChange[]) => Promise<ServiceAccessChange[]>;
  updateTenant: (patch: TenantPatch) => Promise<boolean>;
  loadMoreAudit: () => Promise<void>;
  /** Re-fetches the newest audit entries (pages call this on open). */
  reloadAudit: () => Promise<void>;
  reloadNotifications: () => Promise<void>;
  /** Re-fetches services (the Health page polls this for automated check results). */
  reloadServices: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addNotification: (n: {
    title: string;
    message: string;
    type: NotificationType;
    severity: AppNotification["severity"];
  }) => Promise<boolean>;
}

type Store = StoreState & StoreActions;

const StoreContext = createContext<Store | null>(null);

const EMPTY: Omit<StoreState, "session"> = {
  tenant: null,
  currentUser: null,
  profiles: [],
  services: [],
  ssoConfigs: [],
  categories: [],
  auditLogs: [],
  auditCursor: null,
  notifications: [],
};

/** Runs an API call, toasting the error message on failure. */
async function attempt<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Something went wrong.");
    return null;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>("loading");
  const [data, setData] = useState(EMPTY);
  const patch = (p: Partial<typeof EMPTY>) => setData((d) => ({ ...d, ...p }));

  const refresh = useCallback(async () => {
    let me: { user: Profile; tenant: Tenant };
    try {
      me = await api("/v1/me");
    } catch (e) {
      setData(EMPTY);
      setSession(e instanceof ApiError && e.status === 401 ? "signed_out" : "signed_out");
      if (!(e instanceof ApiError) || e.status !== 401) {
        toast.error(e instanceof Error ? e.message : "Could not load your session.");
      }
      return;
    }
    const { user, tenant } = me;
    try {
      const [svc, cats, notes] = await Promise.all([
        api<{ services: Service[] }>("/v1/services"),
        api<{ categories: ServiceCategory[] }>("/v1/services/categories"),
        api<{ notifications: AppNotification[] }>("/v1/notifications"),
      ]);
      const [users, audit, sso] = await Promise.all([
        canManageUsers(user) ? api<{ users: Profile[] }>("/v1/users") : null,
        canViewAuditLogs(user)
          ? api<{ logs: AuditLog[]; nextCursor: string | null }>("/v1/audit?limit=100")
          : null,
        canManageServices(user)
          ? api<{ ssoConfigs: SsoConfiguration[] }>("/v1/services/sso-configs")
          : null,
      ]);
      setData({
        tenant,
        currentUser: user,
        services: svc.services,
        categories: cats.categories,
        notifications: notes.notifications,
        profiles: users?.users ?? [user],
        auditLogs: audit?.logs ?? [],
        auditCursor: audit?.nextCursor ?? null,
        ssoConfigs: sso?.ssoConfigs ?? [],
      });
      setSession("ready");
    } catch (e) {
      // Admins without MFA can read /v1/me but nothing else until they enrol.
      if (e instanceof ApiError && e.status === 403 && e.message === "mfa_enrolment_required") {
        setData({ ...EMPTY, tenant, currentUser: user, profiles: [user] });
        setSession("mfa_enrolment_required");
        return;
      }
      throw e;
    }
  }, []);

  useEffect(() => {
    // refresh() only sets state after awaiting the API, so this doesn't cascade renders.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async load on mount
    void refresh().catch(() => setSession("signed_out"));
  }, [refresh]);

  const signIn: StoreActions["signIn"] = useCallback(
    async (email, password) => {
      const { data: res, error } = await authClient.signIn.email({ email, password });
      if (error) return { ok: false, error: error.message ?? "Invalid email or password" };
      if (res && "twoFactorRedirect" in res && res.twoFactorRedirect) {
        return { ok: false, twoFactor: true };
      }
      await refresh();
      return { ok: true };
    },
    [refresh],
  );

  const verifyTotp: StoreActions["verifyTotp"] = useCallback(
    async (code, trustDevice) => {
      const { error } = await authClient.twoFactor.verifyTotp({ code, trustDevice });
      if (error) return { ok: false, error: error.message ?? "That code didn't work." };
      await refresh();
      return { ok: true };
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    await authClient.signOut().catch(() => undefined);
    setData(EMPTY);
    setSession("signed_out");
  }, []);

  const launchService: StoreActions["launchService"] = useCallback(async (serviceId) => {
    // Open the tab synchronously so popup blockers allow it, then point it at
    // the URL the API approved.
    const tab = window.open("about:blank", "_blank");
    const res = await attempt(() =>
      api<{ url: string }>(`/v1/services/${serviceId}/launch`, { method: "POST" }),
    );
    if (!res) {
      tab?.close();
      return false;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = res.url;
    } else {
      window.open(res.url, "_blank", "noopener,noreferrer");
    }
    return true;
  }, []);

  const reloadServices = async () =>
    patch({ services: (await api<{ services: Service[] }>("/v1/services")).services });
  const reloadUsers = async () =>
    patch({ profiles: (await api<{ users: Profile[] }>("/v1/users")).users });

  const addService: StoreActions["addService"] = useCallback(async (svc) => {
    const res = await attempt(() =>
      api<{ service: Service }>("/v1/services", { method: "POST", body: svc }),
    );
    if (res) await reloadServices();
    return res?.service ?? null;
  }, []);

  const updateService: StoreActions["updateService"] = useCallback(async (id, body) => {
    const res = await attempt(() => api(`/v1/services/${id}`, { method: "PATCH", body }));
    if (res) await reloadServices();
    return Boolean(res);
  }, []);

  const archiveService: StoreActions["archiveService"] = useCallback(async (id) => {
    const res = await attempt(() => api(`/v1/services/${id}/archive`, { method: "POST" }));
    if (res) await reloadServices();
    return Boolean(res);
  }, []);

  const setServiceHealth: StoreActions["setServiceHealth"] = useCallback(async (id, health) => {
    const res = await attempt(() =>
      api(`/v1/services/${id}/health`, { method: "PATCH", body: { health } }),
    );
    if (res) await reloadServices();
    return Boolean(res);
  }, []);

  const inviteUser: StoreActions["inviteUser"] = useCallback(async (email, fullName, role) => {
    const res = await attempt(() =>
      api("/v1/users", { method: "POST", body: { email, fullName, role } }),
    );
    if (res) await reloadUsers();
    return Boolean(res);
  }, []);

  const resendInvite: StoreActions["resendInvite"] = useCallback(async (id) => {
    return Boolean(await attempt(() => api(`/v1/users/${id}/resend-invite`, { method: "POST" })));
  }, []);

  const updateUser: StoreActions["updateUser"] = useCallback(async (id, body) => {
    const res = await attempt(() => api(`/v1/users/${id}`, { method: "PATCH", body }));
    if (res) await reloadUsers();
    return Boolean(res);
  }, []);

  const toggleUserStatus: StoreActions["toggleUserStatus"] = useCallback(
    async (id) => {
      const target = data.profiles.find((p) => p.id === id);
      if (!target) return false;
      return updateUser(id, { status: target.status === "active" ? "suspended" : "active" });
    },
    [data.profiles, updateUser],
  );

  const saveServiceAccess: StoreActions["saveServiceAccess"] = useCallback(async (changes) => {
    const queue = [...changes];
    const saved: ServiceAccessChange[] = [];
    const failed: ServiceAccessChange[] = [];
    let firstError: unknown;
    const worker = async () => {
      for (let change = queue.shift(); change; change = queue.shift()) {
        try {
          await api(`/v1/users/${change.userId}/services/${change.serviceId}`, {
            method: change.grant ? "PUT" : "DELETE",
          });
          saved.push(change);
        } catch (e) {
          firstError ??= e;
          failed.push(change);
        }
      }
    };
    await Promise.all(Array.from({ length: ACCESS_SAVE_CONCURRENCY }, worker));

    // Apply what was saved locally instead of re-downloading every user.
    const byUser = new Map<string, ServiceAccessChange[]>();
    for (const change of saved) {
      byUser.set(change.userId, [...(byUser.get(change.userId) ?? []), change]);
    }
    setData((d) => ({
      ...d,
      profiles: d.profiles.map((p) => {
        const userChanges = byUser.get(p.id);
        if (!userChanges) return p;
        const ids = new Set(p.assignedServiceIds);
        for (const { serviceId, grant } of userChanges) {
          if (grant) ids.add(serviceId);
          else ids.delete(serviceId);
        }
        return { ...p, assignedServiceIds: [...ids] };
      }),
    }));
    if (failed.length > 0) {
      toast.error(`${failed.length} of ${changes.length} access changes weren't saved.`, {
        description: firstError instanceof Error ? firstError.message : undefined,
      });
    }
    return failed;
  }, []);

  const updateTenant: StoreActions["updateTenant"] = useCallback(async (body) => {
    const res = await attempt(() =>
      api<{ tenant: Tenant }>("/v1/tenant", { method: "PATCH", body }),
    );
    if (res) patch({ tenant: res.tenant });
    return Boolean(res);
  }, []);

  const loadMoreAudit = useCallback(async () => {
    if (!data.auditCursor) return;
    const res = await attempt(() =>
      api<{ logs: AuditLog[]; nextCursor: string | null }>(
        `/v1/audit?limit=100&cursor=${encodeURIComponent(data.auditCursor!)}`,
      ),
    );
    if (res) {
      setData((d) => ({
        ...d,
        auditLogs: [...d.auditLogs, ...res.logs],
        auditCursor: res.nextCursor,
      }));
    }
  }, [data.auditCursor]);

  const reloadAudit = useCallback(async () => {
    const res = await attempt(() =>
      api<{ logs: AuditLog[]; nextCursor: string | null }>("/v1/audit?limit=100"),
    );
    if (res) patch({ auditLogs: res.logs, auditCursor: res.nextCursor });
  }, []);

  const reloadNotifications = useCallback(async () => {
    const res = await attempt(() => api<{ notifications: AppNotification[] }>("/v1/notifications"));
    if (res) patch({ notifications: res.notifications });
  }, []);

  const pollServices = useCallback(async () => {
    const res = await attempt(() => api<{ services: Service[] }>("/v1/services"));
    if (res) patch({ services: res.services });
  }, []);

  const markNotificationRead: StoreActions["markNotificationRead"] = useCallback(async (id) => {
    setData((d) => ({
      ...d,
      notifications: d.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    }));
    await attempt(() => api(`/v1/notifications/${id}/read`, { method: "POST" }));
  }, []);

  const markAllNotificationsRead: StoreActions["markAllNotificationsRead"] =
    useCallback(async () => {
      setData((d) => ({
        ...d,
        notifications: d.notifications.map((notification) => ({ ...notification, isRead: true })),
      }));
      await attempt(() => api("/v1/notifications/read-all", { method: "POST" }));
    }, []);

  const addNotification: StoreActions["addNotification"] = useCallback(async (n) => {
    const res = await attempt(() =>
      api<{ notification: AppNotification }>("/v1/notifications", { method: "POST", body: n }),
    );
    if (res) setData((d) => ({ ...d, notifications: [res.notification, ...d.notifications] }));
    return Boolean(res);
  }, []);

  const value = useMemo<Store>(
    () => ({
      session,
      ...data,
      refresh,
      signIn,
      verifyTotp,
      signOut,
      launchService,
      addService,
      updateService,
      archiveService,
      setServiceHealth,
      inviteUser,
      resendInvite,
      updateUser,
      toggleUserStatus,
      saveServiceAccess,
      updateTenant,
      loadMoreAudit,
      reloadAudit,
      reloadNotifications,
      reloadServices: pollServices,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- actions are stable or listed via data
    [session, data, toggleUserStatus, loadMoreAudit],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
