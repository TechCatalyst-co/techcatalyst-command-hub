import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RoleBadge } from "@/components/brand/StatusBadge";
import { useStore } from "@/lib/store";
import { canManageUsers } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/permissions")({
  head: () => ({ meta: [{ title: "Permissions — Command Hub" }] }),
  component: PermissionsPage,
});

function PermissionsPage() {
  const { profiles, services, currentUser, toggleServiceAccess } = useStore();
  if (!canManageUsers(currentUser)) {
    return (
      <PageHeader title="Insufficient permissions" description="Platform Admin role required." />
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Access matrix"
        title="Permissions"
        description="Per-user, per-service access. Role tier provides default access; explicit assignments override per-service."
      />

      <Card className="bg-surface/60 border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left p-4 text-[10px] font-mono uppercase tracking-widest">
                User
              </th>
              {services.map((s) => (
                <th
                  key={s.id}
                  className="p-3 text-[10px] font-mono uppercase tracking-widest text-center min-w-[120px]"
                >
                  <div className="rotate-[-25deg] inline-block whitespace-nowrap">{s.name}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {profiles
              .filter((p) => p.status !== "disabled")
              .map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-border last:border-0 hover:bg-white/[0.02]"
                >
                  <td className="p-4">
                    <p className="font-medium">{p.fullName}</p>
                    <RoleBadge role={p.role} className="mt-1" />
                  </td>
                  {services.map((s) => (
                    <td key={s.id} className="p-3 text-center">
                      <Checkbox
                        checked={p.assignedServiceIds.includes(s.id)}
                        onCheckedChange={() => {
                          void toggleServiceAccess(p.id, s.id).then(
                            (ok) => ok && toast.success("Access updated."),
                          );
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
