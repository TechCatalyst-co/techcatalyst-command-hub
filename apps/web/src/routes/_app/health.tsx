import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HealthBadge } from "@/components/brand/StatusBadge";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { type HealthStatus, type ServiceUptime, canManageServices } from "@/lib/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/health")({
  head: () => ({ meta: [{ title: "Health Monitor — Command Hub" }] }),
  component: HealthPage,
});

const POLL_MS = 60_000;

function timeAgo(iso?: string): string {
  if (!iso) return "never checked";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

function uptimeClass(u: number) {
  if (u >= 0.99) return "bg-success";
  if (u >= 0.9) return "bg-warning";
  return "bg-alert";
}

/** 24 one-hour bars, oldest on the left; hours with no checks are blank. */
function HourlyBars({ hourly }: { hourly: ServiceUptime["hourly"] }) {
  const byHour = new Map(hourly.map((h) => [new Date(h.hour).getTime(), h.uptime]));
  const thisHour = new Date();
  thisHour.setMinutes(0, 0, 0);
  const hours = Array.from({ length: 24 }, (_, i) => thisHour.getTime() - (23 - i) * 3_600_000);
  return (
    <div className="hidden sm:flex items-end gap-px h-5" aria-hidden>
      {hours.map((t) => {
        const u = byHour.get(t);
        return (
          <span
            key={t}
            title={u === undefined ? undefined : `${Math.round(u * 1000) / 10}%`}
            className={cn("w-1.5 h-full rounded-sm", u === undefined ? "bg-muted" : uptimeClass(u))}
          />
        );
      })}
    </div>
  );
}

function HealthPage() {
  const { services, currentUser, setServiceHealth, reloadServices } = useStore();
  const editable = canManageServices(currentUser);
  const [uptime, setUptime] = useState<Map<string, ServiceUptime>>(new Map());

  const load = useCallback(async () => {
    try {
      const res = await api<{ uptime: ServiceUptime[] }>("/v1/services/uptime");
      setUptime(new Map(res.uptime.map((u) => [u.serviceId, u])));
    } catch {
      // The page still works from the service list; try again on the next poll.
    }
  }, []);

  useEffect(() => {
    // load() only sets state after the request resolves, so this doesn't cascade renders.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount
    void load();
    const timer = setInterval(() => {
      void load();
      void reloadServices();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load, reloadServices]);

  const counts = services.reduce<Record<HealthStatus, number>>(
    (acc, s) => ({ ...acc, [s.health]: (acc[s.health] ?? 0) + 1 }),
    { online: 0, degraded: 0, maintenance: 0, offline: 0, unknown: 0 },
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Live status"
        title="Health Monitor"
        description="Active services with a URL are checked every minute. Two failed checks in a row mark a service offline. Set Maintenance to pause checks."
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {(["online", "degraded", "maintenance", "offline", "unknown"] as HealthStatus[]).map(
          (h) => (
            <Card key={h} className="bg-surface/60 border-border p-4">
              <HealthBadge status={h} />
              <p className="text-3xl font-semibold font-mono tracking-tighter mt-3">{counts[h]}</p>
            </Card>
          ),
        )}
      </div>

      <Card className="bg-surface/60 border-border divide-y divide-border">
        {services.map((s) => {
          const u = uptime.get(s.id);
          return (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.category} · {s.environment} · {timeAgo(s.healthCheckedAt)}
                  {s.lastLatencyMs !== undefined && ` · ${s.lastLatencyMs} ms`}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                {u && (
                  <div className="flex items-center gap-3">
                    <HourlyBars hourly={u.hourly} />
                    <div className="text-right">
                      <p className="font-mono text-sm">
                        {u.uptime === null ? "—" : `${(u.uptime * 100).toFixed(1)}%`}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        24h uptime
                      </p>
                    </div>
                  </div>
                )}
                <HealthBadge status={s.health} />
                {editable && (
                  <Select
                    value={s.health}
                    onValueChange={(v) => {
                      void setServiceHealth(s.id, v as HealthStatus).then(
                        (ok) => ok && toast.success("Health updated."),
                      );
                    }}
                  >
                    <SelectTrigger
                      className="w-40 bg-background/40 h-8"
                      aria-label={`Override health for ${s.name}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="online">Online</SelectItem>
                      <SelectItem value="degraded">Degraded</SelectItem>
                      <SelectItem value="maintenance">Maintenance</SelectItem>
                      <SelectItem value="offline">Offline</SelectItem>
                      <SelectItem value="unknown">Unknown</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
