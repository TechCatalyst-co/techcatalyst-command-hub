import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowUpRight, Boxes, ShieldCheck, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/PageHeader";
import { HealthBadge, RoleBadge, ServiceStatusBadge } from "@/components/brand/StatusBadge";
import { useStore } from "@/lib/store";
import { canLaunchService } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Command Hub" },
      { name: "description", content: "Operations overview for TechCatalyst Command Hub." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const {
    currentUser,
    services,
    profiles,
    notifications,
    auditLogs,
    launchService: launch,
  } = useStore();
  if (!currentUser) return null;

  const activeServices = services.filter((s) => s.status === "active");
  const onlineCount = services.filter((s) => s.health === "online").length;
  const incidents = services.filter(
    (s) => s.health === "degraded" || s.health === "offline",
  ).length;
  const activeUsers = profiles.filter((p) => p.status === "active").length;
  const recentAlerts = notifications.slice(0, 4);
  const recentAudit = auditLogs.slice(0, 5);

  // Group services by category
  const grouped = services.reduce<Record<string, typeof services>>((acc, s) => {
    (acc[s.category] ||= []).push(s);
    return acc;
  }, {});

  const launchService = (id: string, name: string) => {
    void launch(id).then((ok) => ok && toast.success(`Launching ${name}…`));
  };

  return (
    <div className="space-y-10">
      {/* Hero / welcome */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface gradient-hero p-8">
        <div className="absolute -top-20 -right-20 size-80 rounded-full bg-current/15 blur-[80px]" />
        <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono text-glow uppercase tracking-[0.25em] mb-3">
              <span className="size-1.5 rounded-full bg-success animate-pulse shadow-[0_0_6px_oklch(0.72_0.17_160)]" />
              All systems nominal
            </div>
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tighter">
              Welcome back, <span className="text-glow">{currentUser.fullName.split(" ")[0]}</span>.
            </h1>
            <p className="text-muted-foreground mt-2 max-w-xl">
              You have{" "}
              <span className="text-foreground font-mono">
                {notifications.filter((n) => !n.isRead).length}
              </span>{" "}
              unread alerts and{" "}
              <span className="text-foreground font-mono">{activeServices.length}</span> active
              services in production.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <RoleBadge role={currentUser.role} />
              <span className="text-xs font-mono text-muted-foreground">
                Last sign-in:{" "}
                {currentUser.lastLoginAt ? new Date(currentUser.lastLoginAt).toLocaleString() : "—"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="bg-foreground text-background hover:bg-glow">
              <Link to="/services">Browse services</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-border bg-surface/40 hover:bg-white/[0.04]"
            >
              <Link to="/services" search={{ add: true }}>
                Onboard service
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active services"
          value={activeServices.length.toString()}
          sub={`${services.length} total`}
          icon={Boxes}
        />
        <StatCard
          label="Health online"
          value={`${onlineCount}/${services.length}`}
          sub="across all envs"
          icon={Activity}
          accent="success"
        />
        <StatCard
          label="Active users"
          value={activeUsers.toString()}
          sub={`${profiles.length} total`}
          icon={Users}
        />
        <StatCard
          label="Open incidents"
          value={incidents.toString()}
          sub="needs attention"
          icon={Zap}
          accent={incidents > 0 ? "alert" : "neutral"}
        />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Add service", to: "/services" as const, search: { add: true } },
          { label: "Invite user", to: "/users" as const },
          { label: "Health monitor", to: "/health" as const },
          { label: "Audit logs", to: "/audit" as const },
        ].map((q) => (
          <Link
            key={q.label}
            to={q.to}
            search={"search" in q ? q.search : undefined}
            className="group rounded-xl border border-border bg-surface/40 p-4 flex items-center justify-between hover:border-glow/30 hover:bg-surface transition-all"
          >
            <span className="text-sm font-medium">{q.label}</span>
            <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-glow transition-colors" />
          </Link>
        ))}
      </div>

      {/* Service catalog + alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 3xl:grid-cols-4 gap-6">
        <div className="lg:col-span-2 3xl:col-span-3 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Service catalog</h2>
              <p className="text-sm text-muted-foreground">
                Grouped by category. Launch or manage from here.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/services">View all →</Link>
            </Button>
          </div>

          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="space-y-3">
              <div className="flex items-center gap-3">
                <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-glow">
                  {category}
                </h3>
                <div className="h-px flex-1 bg-border" />
                <span className="text-[10px] font-mono text-muted-foreground">{items.length}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 3xl:grid-cols-4 gap-3">
                {items.map((s) => (
                  <Card
                    key={s.id}
                    className="group bg-surface/60 border-border p-5 hover:border-glow/30 hover:-translate-y-0.5 transition-all"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest mb-1">
                          {s.environment}
                        </div>
                        <h4 className="font-medium text-foreground truncate">{s.name}</h4>
                      </div>
                      <ServiceStatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-4">
                      {s.description}
                    </p>
                    <div className="flex items-center justify-between pt-3 border-t border-border/60">
                      <HealthBadge status={s.health} />
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!canLaunchService(currentUser, s)}
                        onClick={() => launchService(s.id, s.name)}
                        className="text-glow hover:text-glow hover:bg-glow/10 disabled:opacity-30"
                      >
                        Launch
                        <ArrowUpRight className="size-3.5 ml-1" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Alerts</h2>
            <p className="text-sm text-muted-foreground">Recent system events.</p>
          </div>
          <Card className="bg-surface/60 border-border divide-y divide-border">
            {recentAlerts.map((n) => (
              <div key={n.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span
                    className={
                      n.severity === "critical"
                        ? "text-[10px] font-mono font-bold text-alert uppercase tracking-widest"
                        : n.severity === "warning"
                          ? "text-[10px] font-mono font-bold text-warning uppercase tracking-widest"
                          : "text-[10px] font-mono font-bold text-glow uppercase tracking-widest"
                    }
                  >
                    {n.type.replace("_", " ")}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {new Date(n.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-sm text-foreground">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.message}</p>
              </div>
            ))}
          </Card>

          <div>
            <h2 className="text-xl font-semibold tracking-tight">Recent activity</h2>
            <p className="text-sm text-muted-foreground">Audit trail snapshot.</p>
          </div>
          <Card className="bg-surface/60 border-border divide-y divide-border">
            {recentAudit.map((log) => (
              <div key={log.id} className="p-3 flex items-start gap-3 text-xs">
                <ShieldCheck
                  className={
                    log.status === "success"
                      ? "size-3.5 text-success mt-0.5 shrink-0"
                      : log.status === "warning"
                        ? "size-3.5 text-warning mt-0.5 shrink-0"
                        : "size-3.5 text-alert mt-0.5 shrink-0"
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-foreground truncate">{log.action}</p>
                  <p className="text-muted-foreground">
                    {log.userName ?? "system"}
                    {log.targetLabel ? ` · ${log.targetLabel}` : ""}
                  </p>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "neutral",
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "neutral" | "success" | "alert";
}) {
  const accentCls =
    accent === "success" ? "text-success" : accent === "alert" ? "text-alert" : "text-glow";
  return (
    <Card className="bg-surface/60 border-border p-5 relative overflow-hidden">
      <div className={`absolute top-3 right-3 ${accentCls}`}>
        <Icon className="size-4 opacity-60" />
      </div>
      <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className="text-3xl font-semibold tracking-tighter text-foreground font-mono mt-2">
        {value}
      </p>
      <p className="text-[10px] font-mono text-muted-foreground mt-1">{sub}</p>
    </Card>
  );
}
