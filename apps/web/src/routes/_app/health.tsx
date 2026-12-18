import { createFileRoute } from "@tanstack/react-router";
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
import { useStore } from "@/lib/store";
import { type HealthStatus, canManageServices } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/health")({
  head: () => ({ meta: [{ title: "Health Monitor — Command Hub" }] }),
  component: HealthPage,
});

function HealthPage() {
  const { services, currentUser, setServiceHealth } = useStore();
  const editable = canManageServices(currentUser);

  const counts = services.reduce<Record<HealthStatus, number>>(
    (acc, s) => ({ ...acc, [s.health]: (acc[s.health] ?? 0) + 1 }),
    { online: 0, degraded: 0, maintenance: 0, offline: 0, unknown: 0 },
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Live status"
        title="Health Monitor"
        description="Manual health overrides for now. Wire uptime APIs to populate this automatically."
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
        {services.map((s) => (
          <div key={s.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium">{s.name}</p>
              <p className="text-xs text-muted-foreground">
                {s.category} · {s.environment}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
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
                  <SelectTrigger className="w-40 bg-background/40 h-8">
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
        ))}
      </Card>
    </div>
  );
}
