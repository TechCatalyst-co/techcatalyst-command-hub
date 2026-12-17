import { createFileRoute, Link } from "@tanstack/react-router";
import { Edit3, Archive, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { HealthBadge, ServiceStatusBadge } from "@/components/brand/StatusBadge";
import { useStore } from "@/lib/store";
import { canManageServices, ROLE_LABEL } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/registry/")({
  head: () => ({ meta: [{ title: "Service Registry — Command Hub" }] }),
  component: RegistryPage,
});

function RegistryPage() {
  const { services, currentUser, archiveService } = useStore();
  const allowed = canManageServices(currentUser);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Registry"
        title="Service Registry"
        description="The system of record for every SaaS platform connected to TechCatalyst."
        actions={
          allowed ? (
            <Button asChild className="bg-foreground text-background hover:bg-glow">
              <Link to="/registry/new">
                <Plus className="size-4 mr-1" /> Add service
              </Link>
            </Button>
          ) : undefined
        }
      />

      {!allowed && (
        <Card className="bg-warning/5 border-warning/20 p-4 text-sm text-warning">
          You have read-only access to the registry. Contact a Platform Admin to make changes.
        </Card>
      )}

      <Card className="bg-surface/60 border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Service
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Category
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Status
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Health
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">Env</TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Required role
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((s) => (
              <TableRow key={s.id} className="border-border hover:bg-white/[0.02]">
                <TableCell>
                  <div>
                    <p className="font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{s.description}</p>
                  </div>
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
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button asChild variant="ghost" size="sm" disabled={!allowed}>
                      <Link to="/registry/$serviceId" params={{ serviceId: s.id }}>
                        <Edit3 className="size-3.5" />
                      </Link>
                    </Button>
                    {allowed && s.status !== "disabled" && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-alert hover:text-alert">
                            <Archive className="size-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-surface border-border">
                          <AlertDialogHeader>
                            <AlertDialogTitle>Disable {s.name}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This service will be hidden from launch. Audit log will record this
                              action. You can re-enable it later from edit.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-alert text-destructive-foreground hover:bg-alert/90"
                              onClick={() => {
                                void archiveService(s.id).then(
                                  (ok) => ok && toast.success(`${s.name} disabled.`),
                                );
                              }}
                            >
                              Disable service
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
