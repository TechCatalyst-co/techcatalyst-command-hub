import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Filter, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { HealthBadge, ServiceStatusBadge } from "@/components/brand/StatusBadge";
import { useStore } from "@/lib/store";
import { canLaunchService, canManageServices } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/services")({
  head: () => ({ meta: [{ title: "Services — Command Hub" }] }),
  component: ServicesPage,
});

function ServicesPage() {
  const { services, currentUser, launchService } = useStore();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services],
  );

  const filtered = services.filter((s) => {
    if (
      search &&
      !s.name.toLowerCase().includes(search.toLowerCase()) &&
      !s.description.toLowerCase().includes(search.toLowerCase())
    )
      return false;
    if (category !== "all" && s.category !== category) return false;
    if (status !== "all" && s.status !== status) return false;
    return true;
  });

  const launch = (id: string, name: string) => {
    const result = launchService(id);
    if (result.ok) toast.success(`Launching ${name}…`);
    else toast.error(result.error ?? `Unable to launch ${name}.`);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog"
        title="Services"
        description="Browse every SaaS platform connected to the Command Hub. Launch what you have access to."
        actions={
          canManageServices(currentUser) ? (
            <Button asChild className="bg-foreground text-background hover:bg-glow">
              <Link to="/registry/new">Add service</Link>
            </Button>
          ) : undefined
        }
      />

      <Card className="bg-surface/60 border-border p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services…"
            className="pl-9 bg-background/40"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full md:w-56 bg-background/40">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full md:w-44 bg-background/40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="maintenance">Maintenance</SelectItem>
            <SelectItem value="coming_soon">Coming soon</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <Card className="bg-surface/60 border-border p-12 text-center">
          <Filter className="size-6 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">No services match the current filters.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <Card
              key={s.id}
              className="group bg-surface/60 border-border p-5 hover:border-glow/30 hover:-translate-y-0.5 transition-all flex flex-col"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-glow uppercase tracking-widest mb-1">
                    {s.category}
                  </div>
                  <h3 className="font-medium text-foreground truncate">{s.name}</h3>
                </div>
                <ServiceStatusBadge status={s.status} />
              </div>
              <p className="text-xs text-muted-foreground line-clamp-3 mb-4 flex-1">
                {s.description}
              </p>
              <div className="flex flex-wrap gap-1 mb-4">
                {s.tags.map((t) => (
                  <Badge
                    key={t}
                    variant="outline"
                    className="text-[10px] font-mono border-border text-muted-foreground"
                  >
                    {t}
                  </Badge>
                ))}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-border/60">
                <HealthBadge status={s.health} />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!canLaunchService(currentUser, s)}
                  onClick={() => launch(s.id, s.name)}
                  className="text-glow hover:text-glow hover:bg-glow/10"
                >
                  Launch <ArrowUpRight className="size-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
