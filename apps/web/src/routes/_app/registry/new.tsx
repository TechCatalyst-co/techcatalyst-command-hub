import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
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
  type ServiceAccessType,
  type ServiceEnvironment,
  type ServiceStatus,
  type SsoProvider,
  type UserRole,
} from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { parseServiceUrl, SERVICE_URL_HINT } from "@/lib/security";

export const Route = createFileRoute("/_app/registry/new")({
  head: () => ({ meta: [{ title: "Add Service — Command Hub" }] }),
  component: NewServiceWizard,
});

const STEPS = ["Basics", "Category & Env", "Access", "Permissions", "SSO", "Review"];

function NewServiceWizard() {
  const { currentUser } = useStore();
  if (!canManageServices(currentUser)) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Insufficient permissions"
          description="Platform Admin role or higher required to add services."
        />
        <Button asChild variant="outline">
          <Link to="/registry">Back</Link>
        </Button>
      </div>
    );
  }
  return <NewServiceForm />;
}

function NewServiceForm() {
  const navigate = useNavigate();
  const { addService, categories } = useStore();
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [serviceUrl, setServiceUrl] = useState("");
  const [healthCheckUrl, setHealthCheckUrl] = useState("");
  const [category, setCategory] = useState(categories[0]?.name ?? "Internal Tools");
  const [environment, setEnvironment] = useState<ServiceEnvironment>("production");
  const [status, setStatus] = useState<ServiceStatus>("active");
  const [accessType, setAccessType] = useState<ServiceAccessType>("direct");
  const [requiredRole, setRequiredRole] = useState<UserRole>("support_admin");
  const [tagsInput, setTagsInput] = useState("");
  const [notes, setNotes] = useState("");
  const [ssoProvider, setSsoProvider] = useState<SsoProvider>("none");
  const [ssoClientId, setSsoClientId] = useState("");
  const [ssoRedirect, setSsoRedirect] = useState("");

  const urlInvalid =
    (serviceUrl.trim() !== "" && !parseServiceUrl(serviceUrl)) ||
    (healthCheckUrl.trim() !== "" && !parseServiceUrl(healthCheckUrl));
  const canNext =
    step === 0 ? name.trim().length > 1 && description.trim().length > 1 && !urlInvalid : true;

  const publish = async (asDraft: boolean) => {
    if (urlInvalid) {
      toast.error(SERVICE_URL_HINT);
      return;
    }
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
      tags: tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      notes: notes || undefined,
    });
    if (!created) return;
    toast.success(asDraft ? "Saved as draft (Coming Soon)." : `${name} published.`);
    navigate({ to: "/registry" });
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <PageHeader
        eyebrow="Onboarding wizard"
        title="Add a new service"
        description="Six steps to register and publish a SaaS platform on the Command Hub."
      />

      {/* Stepper */}
      <div className="flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex-1 flex items-center gap-2 min-w-0">
            <div
              className={cn(
                "size-7 rounded-full flex items-center justify-center text-[10px] font-mono font-bold shrink-0 border",
                i < step
                  ? "bg-glow text-glow-foreground border-glow"
                  : i === step
                    ? "bg-current text-glow border-current shadow-[0_0_15px_-2px_oklch(0.55_0.22_264/0.6)]"
                    : "bg-surface text-muted-foreground border-border",
              )}
            >
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </div>
            <span
              className={cn(
                "text-xs font-medium truncate",
                i === step ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <div className={cn("h-px flex-1 ml-1", i < step ? "bg-glow/40" : "bg-border")} />
            )}
          </div>
        ))}
      </div>

      <Card className="bg-surface/60 border-border p-8">
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <Label>Service name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Invoice Management"
                className="mt-2 bg-background/40"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this service do?"
                rows={4}
                className="mt-2 bg-background/40"
              />
            </div>
            <div>
              <Label>Service URL</Label>
              <Input
                value={serviceUrl}
                onChange={(e) => setServiceUrl(e.target.value)}
                placeholder="https://"
                aria-invalid={urlInvalid}
                className="mt-2 bg-background/40 font-mono"
              />
            </div>
            <div>
              <Label>Health check URL (optional)</Label>
              <Input
                value={healthCheckUrl}
                onChange={(e) => setHealthCheckUrl(e.target.value)}
                placeholder="Defaults to the service URL, e.g. https://app.example.com/healthz"
                className="mt-2 bg-background/40 font-mono"
              />
              {urlInvalid && <p className="mt-1 text-xs text-destructive">{SERVICE_URL_HINT}</p>}
            </div>
            <div>
              <Label>Tags (comma-separated)</Label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="crm, leads, pipeline"
                className="mt-2 bg-background/40 font-mono"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-2 bg-background/40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.name}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Environment</Label>
              <Select
                value={environment}
                onValueChange={(v) => setEnvironment(v as ServiceEnvironment)}
              >
                <SelectTrigger className="mt-2 bg-background/40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production</SelectItem>
                  <SelectItem value="staging">Staging</SelectItem>
                  <SelectItem value="development">Development</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Initial status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as ServiceStatus)}>
                <SelectTrigger className="mt-2 bg-background/40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="coming_soon">Coming Soon</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <Label>Access type</Label>
              <div className="grid grid-cols-2 gap-3 mt-2">
                {(["direct", "sso", "token", "admin_only"] as ServiceAccessType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAccessType(t)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-all",
                      accessType === t
                        ? "border-glow/50 bg-glow/5"
                        : "border-border bg-background/30 hover:border-glow/20",
                    )}
                  >
                    <p className="font-medium text-sm capitalize">{t.replace("_", " ")}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {t === "direct" && "Open in new tab via secure link."}
                      {t === "sso" && "Single sign-on handoff."}
                      {t === "token" && "Token-based launch."}
                      {t === "admin_only" && "Restricted to platform admins."}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <Label>Required role to launch</Label>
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
              <p className="text-xs text-muted-foreground mt-2">
                Users at or above this role tier will see the Launch button.
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <Label>Provider</Label>
              <Select value={ssoProvider} onValueChange={(v) => setSsoProvider(v as SsoProvider)}>
                <SelectTrigger className="mt-2 bg-background/40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (direct link)</SelectItem>
                  <SelectItem value="oauth2">OAuth 2.0</SelectItem>
                  <SelectItem value="saml">SAML</SelectItem>
                  <SelectItem value="jwt">JWT handoff</SelectItem>
                  <SelectItem value="magic_link">Magic link</SelectItem>
                  <SelectItem value="api_key">API key</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {ssoProvider !== "none" && (
              <>
                <div>
                  <Label>Client ID</Label>
                  <Input
                    value={ssoClientId}
                    onChange={(e) => setSsoClientId(e.target.value)}
                    placeholder="prod-client-id"
                    className="mt-2 bg-background/40 font-mono"
                  />
                </div>
                <div>
                  <Label>Redirect URL</Label>
                  <Input
                    value={ssoRedirect}
                    onChange={(e) => setSsoRedirect(e.target.value)}
                    placeholder="https://hub.techcatalyst.co/sso/callback"
                    className="mt-2 bg-background/40 font-mono"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Secrets (client secret, signing keys) are <span className="text-glow">never</span>{" "}
                  stored in this UI. They live in encrypted secrets storage.
                </p>
              </>
            )}
            <div>
              <Label>Notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="mt-2 bg-background/40"
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Review &amp; publish</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Field label="Name" value={name} />
              <Field label="Category" value={category} />
              <Field label="Environment" value={environment} />
              <Field label="Status" value={status} />
              <Field label="Access type" value={accessType} />
              <Field label="Required role" value={ROLE_LABEL[requiredRole]} />
              <Field label="URL" value={serviceUrl || "—"} />
              <Field label="SSO provider" value={ssoProvider} />
            </dl>
            <p className="text-sm text-muted-foreground pt-3">{description}</p>
          </div>
        )}

        <div className="flex justify-between pt-8 mt-6 border-t border-border">
          <div>
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft className="size-4 mr-1" /> Back
              </Button>
            )}
            <Button asChild variant="ghost">
              <Link to="/registry">Cancel</Link>
            </Button>
          </div>
          <div className="flex gap-2">
            {step === STEPS.length - 1 ? (
              <>
                <Button variant="outline" className="border-border" onClick={() => publish(true)}>
                  Save as draft
                </Button>
                <Button
                  className="bg-foreground text-background hover:bg-glow"
                  onClick={() => publish(false)}
                >
                  Publish service
                </Button>
              </>
            ) : (
              <Button
                disabled={!canNext}
                onClick={() => setStep((s) => s + 1)}
                className="bg-foreground text-background hover:bg-glow"
              >
                Next <ArrowRight className="size-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/30 p-3">
      <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className="text-foreground mt-1 capitalize">{value}</p>
    </div>
  );
}
