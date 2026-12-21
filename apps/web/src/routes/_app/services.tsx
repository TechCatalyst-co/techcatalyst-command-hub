import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Archive, ArrowUpRight, Edit3, Filter, LayoutGrid, List, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { HealthBadge, ServiceStatusBadge } from "@/components/brand/StatusBadge";
import { ServiceFormSheet } from "@/components/services/ServiceFormSheet";
import { useStore } from "@/lib/store";
import { canLaunchService, canManageServices, ROLE_LABEL, type Service } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/services")({
  // ?add=true opens the add form directly (used by the dashboard shortcuts).
  validateSearch: z.object({ add: z.boolean().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Services — Command Hub" }] }),
  component: ServicesPage,
});

type View = "grid" | "table";

function ServicesPage() {
  const { services, currentUser, launchService, archiveService } = useStore();
  const { add } = Route.useSearch();
  const navigate = useNavigate({ from: "/services" });
  const manage = canManageServices(currentUser);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [view, setView] = useState<View>("grid");

  // The form sheet is open for a new service (add) or an existing one (editing).
  const [editing, setEditing] = useState<Service | null>(null);
  const [adding, setAdding] = useState(false);
  const addOpen = manage && (adding || Boolean(add));
  const sheetOpen = addOpen || editing !== null;

  const closeSheet = () => {
    setAdding(false);
    setEditing(null);
    if (add) void navigate({ search: {}, replace: true });
  };

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services],
  );

  const filtered = services.filter((s) => {
    const q = search.toLowerCase();
    if (
      q &&
      !s.name.toLowerCase().includes(q) &&
      !s.description.toLowerCase().includes(q) &&
      !s.tags.some((t) => t.toLowerCase().includes(q))
    )
      return false;
    if (category !== "all" && s.category !== category) return false;
    if (status !== "all" && s.status !== status) return false;
    return true;
  });

  const launch = (s: Service) => {
    void launchService(s.id).then((ok) => ok && toast.success(`Launching ${s.name}…`));
  };

  const actions = (s: Service) => (
    <ServiceActions
      service={s}
      canLaunch={canLaunchService(currentUser, s)}
      manage={manage}
      onLaunch={() => launch(s)}
      onEdit={() => setEditing(s)}
      onDisable={() => {
        void archiveService(s.id).then((ok) => ok && toast.success(`${s.name} disabled.`));
      }}
    />
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog"
        title="Services"
        description="Every platform connected to the Command Hub. Launch what you have access to, and add or edit services from here."
        actions={
          manage ? (
            <Button
              onClick={() => setAdding(true)}
              className="bg-foreground text-background hover:bg-glow"
            >
              <Plus className="size-4 mr-1" /> Add service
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
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(v) => v && setView(v as View)}
          className="shrink-0"
        >
          <ToggleGroupItem value="grid" aria-label="Card view">
            <LayoutGrid className="size-4" />
          </ToggleGroupItem>
          <ToggleGroupItem value="table" aria-label="Table view">
            <List className="size-4" />
          </ToggleGroupItem>
        </ToggleGroup>
      </Card>

      {filtered.length === 0 ? (
        <Card className="bg-surface/60 border-border p-12 text-center">
          <Filter className="size-6 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">No services match the current filters.</p>
        </Card>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5 gap-4">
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
                {actions(s)}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="bg-surface/60 border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                {["Service", "Category", "Status", "Health", "Env", "Required role"].map((h) => (
                  <TableHead key={h} className="text-[10px] font-mono uppercase tracking-widest">
                    {h}
                  </TableHead>
                ))}
                <TableHead className="text-[10px] font-mono uppercase tracking-widest text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id} className="border-border hover:bg-white/[0.02]">
                  <TableCell>
                    <p className="font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{s.description}</p>
                  </TableCell>
                  <TableCell className="text-sm">{s.category}</TableCell>
                  <TableCell>
                    <ServiceStatusBadge status={s.status} />
                  </TableCell>
                  <TableCell>
                    <HealthBadge status={s.health} />
                  </TableCell>
                  <TableCell>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      {s.environment}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {ROLE_LABEL[s.requiredRole]}
                  </TableCell>
                  <TableCell className="text-right">{actions(s)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {manage && (
        <ServiceFormSheet
          open={sheetOpen}
          onOpenChange={(o) => !o && closeSheet()}
          service={editing}
        />
      )}
    </div>
  );
}

function ServiceActions({
  service,
  canLaunch,
  manage,
  onLaunch,
  onEdit,
  onDisable,
}: {
  service: Service;
  canLaunch: boolean;
  manage: boolean;
  onLaunch: () => void;
  onEdit: () => void;
  onDisable: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      {manage && (
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${service.name}`}>
          <Edit3 className="size-3.5" />
        </Button>
      )}
      {manage && service.status !== "disabled" && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="text-alert hover:text-alert"
              aria-label={`Disable ${service.name}`}
            >
              <Archive className="size-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="bg-surface border-border">
            <AlertDialogHeader>
              <AlertDialogTitle>Disable {service.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                This service will be hidden from launch. The audit log will record this action. You
                can re-enable it later from edit.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-alert text-destructive-foreground hover:bg-alert/90"
                onClick={onDisable}
              >
                Disable service
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={!canLaunch}
        onClick={onLaunch}
        className="text-glow hover:text-glow hover:bg-glow/10"
      >
        Launch <ArrowUpRight className="size-3.5 ml-1" />
      </Button>
    </div>
  );
}
