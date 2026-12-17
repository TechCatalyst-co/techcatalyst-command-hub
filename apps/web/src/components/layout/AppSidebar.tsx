import { Link, useLocation } from "@tanstack/react-router";
import {
  Activity,
  Bell,
  FileClock,
  Gauge,
  KeyRound,
  LayoutDashboard,
  PlusCircle,
  Settings,
  ShieldCheck,
  SquareStack,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useStore } from "@/lib/store";
import {
  ROLE_LABEL,
  canManageServices,
  canManageSettings,
  canManageUsers,
  canViewAuditLogs,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible?: boolean;
}

export function AppSidebar() {
  const location = useLocation();
  const { currentUser, notifications } = useStore();
  const unread = notifications.filter((n) => !n.isRead).length;

  const primary: NavItem[] = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/services", label: "Services", icon: SquareStack },
    {
      to: "/registry",
      label: "Service Registry",
      icon: Gauge,
      visible: canManageServices(currentUser),
    },
    {
      to: "/registry/new",
      label: "Add Service",
      icon: PlusCircle,
      visible: canManageServices(currentUser),
    },
  ];
  const ops: NavItem[] = [
    { to: "/health", label: "Health Monitor", icon: Activity },
    { to: "/notifications", label: "Notifications", icon: Bell },
    { to: "/audit", label: "Audit Logs", icon: FileClock, visible: canViewAuditLogs(currentUser) },
  ];
  const admin: NavItem[] = [
    { to: "/users", label: "Users", icon: Users, visible: canManageUsers(currentUser) },
    {
      to: "/permissions",
      label: "Permissions",
      icon: KeyRound,
      visible: canManageUsers(currentUser),
    },
    { to: "/settings", label: "Settings", icon: Settings, visible: canManageSettings(currentUser) },
  ];

  const renderGroup = (label: string, items: NavItem[]) => {
    const visibleItems = items.filter((i) => i.visible !== false);
    if (visibleItems.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-4 py-2 text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-[0.2em]">
          {label}
        </div>
        {visibleItems.map((item) => {
          const isActive =
            item.to === "/dashboard"
              ? location.pathname === "/dashboard"
              : location.pathname.startsWith(item.to);
          const Icon = item.icon;
          const showBadge = item.to === "/notifications" && unread > 0;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-all",
                isActive
                  ? "bg-glow/10 text-glow border border-glow/20 shadow-[0_0_15px_-5px_oklch(0.82_0.15_210/0.3)]"
                  : "text-muted-foreground border border-transparent hover:text-foreground hover:bg-white/[0.03]",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1 font-medium">{item.label}</span>
              {showBadge && (
                <span className="text-[10px] font-mono font-bold bg-alert text-destructive-foreground rounded-full px-1.5 py-px">
                  {unread}
                </span>
              )}
              {isActive && (
                <span className="size-1.5 rounded-full bg-glow shadow-[0_0_6px_oklch(0.82_0.15_210)]" />
              )}
            </Link>
          );
        })}
      </div>
    );
  };

  return (
    <aside className="w-64 shrink-0 border-r border-border bg-sidebar flex flex-col h-screen sticky top-0">
      <div className="p-6 border-b border-sidebar-border">
        <Link to="/dashboard">
          <Logo />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-6 space-y-6">
        {renderGroup("Command", primary)}
        {renderGroup("Operations", ops)}
        {renderGroup("Administration", admin)}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="rounded-xl bg-surface-elevated/60 border border-border p-3">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="size-3.5 text-glow" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">
              Tenant
            </span>
          </div>
          <p className="text-sm font-semibold text-foreground">TechCatalyst</p>
          <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
            {currentUser ? ROLE_LABEL[currentUser.role] : "—"}
          </p>
        </div>
      </div>
    </aside>
  );
}
