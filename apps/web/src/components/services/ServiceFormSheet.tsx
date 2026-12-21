import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useStore } from "@/lib/store";
import {
  ROLE_LABEL,
  type HealthStatus,
  type Service,
  type ServiceAccessType,
  type ServiceEnvironment,
  type ServiceStatus,
  type UserRole,
} from "@/lib/types";
import { parseServiceUrl, SERVICE_URL_HINT } from "@/lib/security";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ROLES: UserRole[] = [
  "read_only",
  "billing_admin",
  "support_admin",
  "platform_admin",
  "super_admin",
];

const ACCESS_TYPES: { value: ServiceAccessType; label: string; hint: string }[] = [
  { value: "direct", label: "Direct", hint: "Open in new tab via secure link." },
  { value: "sso", label: "SSO", hint: "Single sign-on handoff." },
  { value: "token", label: "Token", hint: "Token-based launch." },
  { value: "admin_only", label: "Admin only", hint: "Restricted to platform admins." },
];

/**
 * One form for both adding and editing a service. `service` set means edit
 * mode; null means add mode.
 */
export function ServiceFormSheet({
  open,
  onOpenChange,
  service,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service: Service | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-surface border-border">
        {/* Keyed so the fields reset when switching between services. */}
        <ServiceForm
          key={service?.id ?? "new"}
          service={service}
          onDone={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function ServiceForm({ service, onDone }: { service: Service | null; onDone: () => void }) {
  const { addService, updateService, categories } = useStore();
  const editing = service !== null;

  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [serviceUrl, setServiceUrl] = useState(service?.serviceUrl ?? "");
  const [healthCheckUrl, setHealthCheckUrl] = useState(service?.healthCheckUrl ?? "");
  const [tagsInput, setTagsInput] = useState(service?.tags.join(", ") ?? "");
  const [category, setCategory] = useState(
    service?.category ?? categories[0]?.name ?? "Internal Tools",
  );
  const [environment, setEnvironment] = useState<ServiceEnvironment>(
    service?.environment ?? "production",
  );
  const [status, setStatus] = useState<ServiceStatus>(service?.status ?? "active");
  const [health, setHealth] = useState<HealthStatus>(service?.health ?? "unknown");
  const [accessType, setAccessType] = useState<ServiceAccessType>(service?.accessType ?? "direct");
  const [requiredRole, setRequiredRole] = useState<UserRole>(
    service?.requiredRole ?? "support_admin",
  );
  const [notes, setNotes] = useState(service?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const urlInvalid = serviceUrl.trim() !== "" && !parseServiceUrl(serviceUrl);
  const healthUrlInvalid = healthCheckUrl.trim() !== "" && !parseServiceUrl(healthCheckUrl);
  const canSave =
    name.trim().length > 1 && description.trim().length > 1 && !urlInvalid && !healthUrlInvalid;

  // Keep the category list complete even if a service uses one that was removed.
  const categoryNames = Array.from(new Set([...categories.map((c) => c.name), category]));

  const tags = tagsInput
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const save = async (asDraft = false) => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (editing) {
        const ok = await updateService(service.id, {
          name,
          description,
          // Empty strings clear the URLs.
          serviceUrl: serviceUrl.trim(),
          healthCheckUrl: healthCheckUrl.trim(),
          category,
          environment,
          status,
          health,
          accessType,
          requiredRole,
          tags,
          notes: notes || undefined,
        });
        if (!ok) return;
        toast.success(`${name} updated.`);
      } else {
        const created = await addService({
          name,
          description,
          serviceUrl: serviceUrl.trim() || undefined,
          healthCheckUrl: healthCheckUrl.trim() || undefined,
          category,
          environment,
          status: asDraft ? "coming_soon" : status,
          accessType,
          requiredRole,
          tags,
          notes: notes || undefined,
        });
        if (!created) return;
        toast.success(asDraft ? "Saved as draft (Coming Soon)." : `${name} published.`);
      }
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SheetHeader>
        <SheetTitle>{editing ? `Edit ${service.name}` : "Add a service"}</SheetTitle>
        <SheetDescription>
          {editing
            ? "Changes are recorded in the audit log."
            : "Register a platform on the Command Hub. Health checks start once it has a URL."}
        </SheetDescription>
      </SheetHeader>

      <Section title="Basics">
        <Field label="Service name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Invoice Management"
            className="bg-background/40"
          />
        </Field>
        <Field label="Description">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does this service do?"
            rows={3}
            className="bg-background/40"
          />
        </Field>
        <Field label="Service URL" error={urlInvalid ? SERVICE_URL_HINT : undefined}>
          <Input
            value={serviceUrl}
            onChange={(e) => setServiceUrl(e.target.value)}
            placeholder="https://"
            aria-invalid={urlInvalid}
            className="bg-background/40 font-mono"
          />
        </Field>
        <Field
          label="Health check URL (optional)"
          error={healthUrlInvalid ? SERVICE_URL_HINT : undefined}
        >
          <Input
            value={healthCheckUrl}
            onChange={(e) => setHealthCheckUrl(e.target.value)}
            placeholder="Defaults to the service URL, e.g. https://app.example.com/healthz"
            aria-invalid={healthUrlInvalid}
            className="bg-background/40 font-mono"
          />
        </Field>
        <Field label="Tags (comma-separated)">
          <Input
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="crm, leads, pipeline"
            className="bg-background/40 font-mono"
          />
        </Field>
      </Section>

      <Section title="Classification">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="bg-background/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categoryNames.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Environment">
            <Select
              value={environment}
              onValueChange={(v) => setEnvironment(v as ServiceEnvironment)}
            >
              <SelectTrigger className="bg-background/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="production">Production</SelectItem>
                <SelectItem value="staging">Staging</SelectItem>
                <SelectItem value="development">Development</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onValueChange={(v) => setStatus(v as ServiceStatus)}>
              <SelectTrigger className="bg-background/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="coming_soon">Coming Soon</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {editing && (
            <Field label="Health (manual override)">
              <Select value={health} onValueChange={(v) => setHealth(v as HealthStatus)}>
                <SelectTrigger className="bg-background/40">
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
            </Field>
          )}
        </div>
      </Section>

      <Section title="Access">
        <div className="grid grid-cols-2 gap-2">
          {ACCESS_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setAccessType(t.value)}
              className={cn(
                "rounded-xl border p-3 text-left transition-all",
                accessType === t.value
                  ? "border-glow/50 bg-glow/5"
                  : "border-border bg-background/30 hover:border-glow/20",
              )}
            >
              <p className="font-medium text-sm">{t.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{t.hint}</p>
            </button>
          ))}
        </div>
        <Field label="Required role to launch">
          <Select value={requiredRole} onValueChange={(v) => setRequiredRole(v as UserRole)}>
            <SelectTrigger className="bg-background/40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-2">
            Users at or above this role tier see the Launch button.
          </p>
        </Field>
        <Field label="Notes (optional)">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="bg-background/40"
          />
        </Field>
      </Section>

      <div className="flex justify-end gap-2 pt-4 border-t border-border">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        {!editing && (
          <Button
            variant="outline"
            className="border-border"
            disabled={!canSave || saving}
            onClick={() => void save(true)}
          >
            Save as draft
          </Button>
        )}
        <Button
          disabled={!canSave || saving}
          onClick={() => void save()}
          className="bg-foreground text-background hover:bg-glow"
        >
          {editing ? "Save changes" : "Publish service"}
        </Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-glow">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
