import { cn } from "@/lib/utils";
import type { HealthStatus, ServiceStatus, UserRole, UserStatus } from "@/lib/types";
import { ROLE_LABEL } from "@/lib/types";

const SERVICE_STATUS_STYLES: Record<ServiceStatus, { label: string; cls: string; dot: string }> = {
  active: {
    label: "Active",
    cls: "bg-success/10 text-success border-success/20",
    dot: "bg-success",
  },
  maintenance: {
    label: "Maintenance",
    cls: "bg-warning/10 text-warning border-warning/20",
    dot: "bg-warning",
  },
  disabled: {
    label: "Disabled",
    cls: "bg-muted text-muted-foreground border-border",
    dot: "bg-muted-foreground",
  },
  coming_soon: { label: "Coming Soon", cls: "bg-glow/10 text-glow border-glow/20", dot: "bg-glow" },
};

const HEALTH_STYLES: Record<HealthStatus, { label: string; cls: string; dot: string }> = {
  online: {
    label: "Online",
    cls: "bg-success/10 text-success border-success/20",
    dot: "bg-success",
  },
  degraded: {
    label: "Degraded",
    cls: "bg-warning/10 text-warning border-warning/20",
    dot: "bg-warning",
  },
  maintenance: { label: "Maintenance", cls: "bg-glow/10 text-glow border-glow/20", dot: "bg-glow" },
  offline: { label: "Offline", cls: "bg-alert/10 text-alert border-alert/20", dot: "bg-alert" },
  unknown: {
    label: "Unknown",
    cls: "bg-muted text-muted-foreground border-border",
    dot: "bg-muted-foreground",
  },
};

const USER_STATUS_STYLES: Record<UserStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "bg-success/10 text-success border-success/20" },
  invited: { label: "Invited", cls: "bg-glow/10 text-glow border-glow/20" },
  suspended: { label: "Suspended", cls: "bg-warning/10 text-warning border-warning/20" },
  disabled: { label: "Disabled", cls: "bg-alert/10 text-alert border-alert/20" },
};

const ROLE_STYLES: Record<UserRole, string> = {
  super_admin: "bg-current/15 text-glow border-current/30",
  platform_admin: "bg-current/10 text-glow border-current/20",
  support_admin: "bg-glow/10 text-glow border-glow/20",
  billing_admin: "bg-warning/10 text-warning border-warning/20",
  read_only: "bg-muted text-muted-foreground border-border",
};

const baseChip =
  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold uppercase tracking-wider";

export function ServiceStatusBadge({
  status,
  className,
}: {
  status: ServiceStatus;
  className?: string;
}) {
  const s = SERVICE_STATUS_STYLES[status];
  return (
    <span className={cn(baseChip, s.cls, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function HealthBadge({ status, className }: { status: HealthStatus; className?: string }) {
  const s = HEALTH_STYLES[status];
  return (
    <span className={cn(baseChip, s.cls, className)}>
      <span
        className={cn("size-1.5 rounded-full", s.dot, status === "online" && "animate-pulse")}
      />
      {s.label}
    </span>
  );
}

export function UserStatusBadge({ status, className }: { status: UserStatus; className?: string }) {
  const s = USER_STATUS_STYLES[status];
  return <span className={cn(baseChip, s.cls, className)}>{s.label}</span>;
}

export function RoleBadge({ role, className }: { role: UserRole; className?: string }) {
  return <span className={cn(baseChip, ROLE_STYLES[role], className)}>{ROLE_LABEL[role]}</span>;
}
