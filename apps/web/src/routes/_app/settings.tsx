import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStore } from "@/lib/store";
import { ROLE_LABEL, canManageSettings } from "@/lib/types";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: "Settings — Command Hub" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { tenant, categories, ssoConfigs, services, currentUser, updateTenant } = useStore();
  const [name, setName] = useState(tenant?.name ?? "");
  const [primaryColor, setPrimaryColor] = useState(tenant?.primaryColor ?? "#1e4290");

  if (!tenant || !canManageSettings(currentUser)) {
    return (
      <PageHeader
        title="Insufficient permissions"
        description="Platform Admin role or higher required to view settings."
      />
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Tenant profile, branding, security, and integrations."
      />

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList className="bg-surface/60 border border-border">
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="sso">SSO</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card className="bg-surface/60 border-border p-6 space-y-4">
            <div>
              <Label>Company name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2 bg-background/40"
              />
            </div>
            <div>
              <Label>Tenant slug</Label>
              <Input
                value={tenant.slug}
                readOnly
                className="mt-2 bg-background/40 font-mono opacity-70"
              />
            </div>
            <Button
              onClick={() =>
                void updateTenant({ name }).then((ok) => ok && toast.success("Company updated."))
              }
              className="bg-foreground text-background hover:bg-glow"
            >
              Save changes
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="branding">
          <Card className="bg-surface/60 border-border p-6 space-y-4">
            <div>
              <Label>Primary color</Label>
              <Input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="mt-2 bg-background/40 font-mono"
              />
            </div>
            <Button
              onClick={() =>
                void updateTenant({ primaryColor }).then(
                  (ok) => ok && toast.success("Branding updated."),
                )
              }
              className="bg-foreground text-background hover:bg-glow"
            >
              Save branding
            </Button>
            <p className="text-xs text-muted-foreground">
              Tenant-scoped branding. White-label ready for future tenants.
            </p>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card className="bg-surface/60 border-border p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-border">
              <div>
                <p className="font-medium">Require MFA for admin roles</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Platform Admins and Super Admins must enrol an authenticator app before using the
                  hub. Only a Super Admin can change this.
                </p>
              </div>
              <Switch
                checked={tenant.security?.requireMfaForAdmins ?? true}
                disabled={currentUser?.role !== "super_admin"}
                onCheckedChange={(v) =>
                  void updateTenant({ security: { requireMfaForAdmins: v } }).then(
                    (ok) => ok && toast.success("Security policy updated."),
                  )
                }
              />
            </div>
            {[
              {
                label: "Auto-suspend after 30 days inactive",
                desc: "Reduce attack surface from stale accounts.",
              },
              {
                label: "IP allowlist for admin actions",
                desc: "Restrict mutating endpoints to approved networks.",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="flex items-start justify-between gap-4 pb-4 border-b border-border last:border-0 last:pb-0"
              >
                <div>
                  <p className="font-medium">{s.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.desc} (Coming soon)</p>
                </div>
                <Switch disabled />
              </div>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="sso">
          <Card className="bg-surface/60 border-border divide-y divide-border">
            {ssoConfigs.length === 0 && (
              <p className="p-6 text-sm text-muted-foreground">No SSO configurations yet.</p>
            )}
            {ssoConfigs.map((c) => {
              const svc = services.find((s) => s.id === c.serviceId);
              return (
                <div key={c.id} className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      Service
                    </p>
                    <p className="font-medium">{svc?.name ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      Provider
                    </p>
                    <p className="font-mono uppercase">{c.providerType}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      Status
                    </p>
                    <p className="text-glow font-mono uppercase text-xs">{c.status}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                      Client ID
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{c.clientId ?? "—"}</p>
                  </div>
                </div>
              );
            })}
            <p className="p-4 text-xs text-muted-foreground">
              Secrets are never displayed here. Manage them in encrypted secrets storage.
            </p>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card className="bg-surface/60 border-border p-6 space-y-4">
            {[
              "Service down alerts",
              "Maintenance windows",
              "Access changes",
              "Security notices",
              "Billing reminders",
            ].map((n) => (
              <div
                key={n}
                className="flex items-center justify-between pb-3 border-b border-border last:border-0 last:pb-0"
              >
                <p className="font-medium text-sm">{n}</p>
                <Switch defaultChecked />
              </div>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card className="bg-surface/60 border-border divide-y divide-border">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.description}</p>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">#{c.sortOrder}</span>
              </div>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card className="bg-surface/60 border-border p-6 space-y-3">
            <p className="text-sm">
              Integrations are managed externally and surfaced here when wired:
            </p>
            <ul className="text-sm space-y-2 text-muted-foreground">
              <li className="font-mono">
                • Lovable Cloud (auth, DB, storage) — <span className="text-glow">not enabled</span>
              </li>
              <li className="font-mono">
                • Uptime monitor API — <span className="text-muted-foreground">placeholder</span>
              </li>
              <li className="font-mono">
                • Slack alerts — <span className="text-muted-foreground">placeholder</span>
              </li>
            </ul>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="bg-surface/60 border-border p-4 text-xs text-muted-foreground">
        Built-in roles available: {Object.values(ROLE_LABEL).join(" · ")}
      </Card>
    </div>
  );
}
