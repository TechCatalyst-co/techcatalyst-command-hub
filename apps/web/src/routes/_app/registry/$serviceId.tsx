import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import {
  ROLE_LABEL,
  canManageServices,
  type HealthStatus,
  type Service,
  type ServiceStatus,
  type UserRole,
} from "@/lib/types";
import { parseServiceUrl, SERVICE_URL_HINT } from "@/lib/security";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/registry/$serviceId")({
  head: () => ({ meta: [{ title: "Edit service — Command Hub" }] }),
  component: EditServicePage,
});

function EditServicePage() {
  const { serviceId } = Route.useParams();
  const { services, currentUser } = useStore();
  const service = services.find((s) => s.id === serviceId);

  if (!service) {
    return (
      <div className="space-y-4">
        <PageHeader title="Service not found" />
        <Button asChild variant="outline">
          <Link to="/registry">
            <ArrowLeft className="size-4 mr-1" /> Back to registry
          </Link>
        </Button>
      </div>
    );
  }

  if (!canManageServices(currentUser)) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Insufficient permissions"
          description="Platform Admin role or higher required to edit services."
        />
        <Button asChild variant="outline">
          <Link to="/registry">Back</Link>
        </Button>
      </div>
    );
  }

  return <EditServiceForm service={service} />;
}

function EditServiceForm({ service }: { service: Service }) {
  const navigate = useNavigate();
  const { updateService, archiveService } = useStore();
  const [name, setName] = useState(service.name);
  const [description, setDescription] = useState(service.description);
  const [serviceUrl, setServiceUrl] = useState(service.serviceUrl ?? "");
  const [healthCheckUrl, setHealthCheckUrl] = useState(service.healthCheckUrl ?? "");
  const [status, setStatus] = useState<ServiceStatus>(service.status);
  const [health, setHealth] = useState<HealthStatus>(service.health);
  const [requiredRole, setRequiredRole] = useState<UserRole>(service.requiredRole);
  const [notes, setNotes] = useState(service.notes ?? "");

  const urlInvalid = serviceUrl.trim() !== "" && !parseServiceUrl(serviceUrl);
  const healthUrlInvalid = healthCheckUrl.trim() !== "" && !parseServiceUrl(healthCheckUrl);

  const save = async () => {
    if (urlInvalid || healthUrlInvalid) {
      toast.error(SERVICE_URL_HINT);
      return;
    }
    const ok = await updateService(service.id, {
      name,
      description,
      // Empty strings clear the URLs.
      serviceUrl: serviceUrl.trim(),
      healthCheckUrl: healthCheckUrl.trim(),
      status,
      health,
      requiredRole,
      notes: notes || undefined,
    });
    if (!ok) return;
    toast.success("Service updated.");
    navigate({ to: "/registry" });
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <PageHeader
        eyebrow="Editing"
        title={service.name}
        description="Modify service metadata, status, and access controls. All changes are recorded in the audit log."
      />

      <Card className="bg-surface/60 border-border p-8 space-y-5">
        <div>
          <Label>Name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 bg-background/40"
          />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="mt-2 bg-background/40"
          />
        </div>
        <div>
          <Label>Service URL</Label>
          <Input
            value={serviceUrl}
            onChange={(e) => setServiceUrl(e.target.value)}
            aria-invalid={urlInvalid}
            className="mt-2 bg-background/40 font-mono"
          />
          {urlInvalid && <p className="mt-1 text-xs text-destructive">{SERVICE_URL_HINT}</p>}
        </div>
        <div>
          <Label>Health check URL (optional)</Label>
          <Input
            value={healthCheckUrl}
            onChange={(e) => setHealthCheckUrl(e.target.value)}
            aria-invalid={healthUrlInvalid}
            placeholder="Defaults to the service URL, e.g. https://app.example.com/healthz"
            className="mt-2 bg-background/40 font-mono"
          />
          {healthUrlInvalid && <p className="mt-1 text-xs text-destructive">{SERVICE_URL_HINT}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as ServiceStatus)}>
              <SelectTrigger className="mt-2 bg-background/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="coming_soon">Coming Soon</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Health</Label>
            <Select value={health} onValueChange={(v) => setHealth(v as HealthStatus)}>
              <SelectTrigger className="mt-2 bg-background/40">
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
          </div>
        </div>
        <div>
          <Label>Required role</Label>
          <Select value={requiredRole} onValueChange={(v) => setRequiredRole(v as UserRole)}>
            <SelectTrigger className="mt-2 bg-background/40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(
                [
                  "read_only",
                  "billing_admin",
                  "support_admin",
                  "platform_admin",
                  "super_admin",
                ] as UserRole[]
              ).map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Notes</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="mt-2 bg-background/40"
          />
        </div>

        <div className="flex justify-between pt-4 border-t border-border">
          <Button
            variant="ghost"
            className="text-alert hover:text-alert"
            onClick={() => {
              void archiveService(service.id).then((ok) => {
                if (!ok) return;
                toast.success(`${service.name} disabled.`);
                navigate({ to: "/registry" });
              });
            }}
          >
            <Trash2 className="size-4 mr-1" /> Disable service
          </Button>
          <div className="flex gap-2">
            <Button asChild variant="outline" className="border-border">
              <Link to="/registry">Cancel</Link>
            </Button>
            <Button onClick={save} className="bg-foreground text-background hover:bg-glow">
              Save changes
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
