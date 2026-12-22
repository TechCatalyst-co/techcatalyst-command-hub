import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PickerList } from "@/components/permissions/PickerList";
import {
  ROLE_LABEL,
  canAssignRole,
  canManageServices,
  canManageSettings,
  canManageUsers,
  canViewAuditLogs,
  serviceAccessBasis,
  type Profile,
  type Service,
  type UserRole,
} from "@/lib/types";
import { ROLES } from "@/lib/access";
import { cn } from "@/lib/utils";

/** Each check is the one the app and API enforce, so this can't drift from them. */
const CAPABILITIES: { label: string; detail: string; allows: (sample: Profile) => boolean }[] = [
  {
    label: "Open services",
    detail: "Below Platform Admin, only the ones assigned to them",
    allows: () => true,
  },
  {
    label: "Read audit logs",
    detail: "Sign-ins, launches and every admin change",
    allows: canViewAuditLogs,
  },
  {
    label: "Manage services",
    detail: "Add, edit and archive services, and set their health",
    allows: canManageServices,
  },
  {
    label: "Manage users and access",
    detail: "Invite and suspend users, change roles and service access",
    allows: canManageUsers,
  },
  {
    label: "Change workspace settings",
    detail: "Company details and branding",
    allows: canManageSettings,
  },
  {
    label: "Appoint Super Admins",
    detail: "Grant the highest role to someone else",
    allows: (sample) => canAssignRole(sample, "super_admin"),
  },
];

const sampleUser = (role: UserRole): Profile => ({
  id: "",
  tenantId: "",
  fullName: "",
  email: "",
  role,
  status: "active",
  createdAt: "",
  assignedServiceIds: [],
});

function serviceReach(role: UserRole, services: Service[]) {
  const bases = services.map((s) => serviceAccessBasis({ role, assignedServiceIds: [] }, s));
  return {
    automatic: bases.filter((b) => b === "role").length,
    assignable: bases.filter((b) => b === "unassigned").length,
  };
}

interface RolesViewProps {
  profiles: Profile[];
  services: Service[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (q: string) => void;
  onShowUsers: (role: UserRole) => void;
}

export function RolesView({
  profiles,
  services,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  onShowUsers,
}: RolesViewProps) {
  const countOf = (role: UserRole) => profiles.filter((p) => p.role === role).length;
  const q = query.trim().toLowerCase();
  const items = ROLES.filter((r) => ROLE_LABEL[r].toLowerCase().includes(q)).map((role) => {
    const n = countOf(role);
    return { id: role, title: ROLE_LABEL[role], subtitle: `${n} ${n === 1 ? "user" : "users"}` };
  });
  const role = ROLES.find((r) => r === selectedId) ?? items[0]?.id ?? ROLES[0];
  const sample = sampleUser(role);
  const reach = serviceReach(role, services);
  const users = countOf(role);

  return (
    <>
      <PickerList
        items={items}
        selectedId={role}
        onSelect={onSelect}
        noun="roles"
        query={query}
        onQueryChange={onQueryChange}
      />
      <Card className="bg-surface/60 border-border flex flex-col overflow-hidden lg:h-full">
        <div className="p-4 flex flex-wrap items-start gap-4 border-b border-border">
          <div className="flex-1 min-w-60">
            <h2 className="text-lg font-semibold">{ROLE_LABEL[role]}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {reach.automatic > 0
                ? `Opens ${reach.automatic} of ${services.length} services without an assignment.`
                : `Can be assigned ${reach.assignable} of ${services.length} services.`}
            </p>
          </div>
          <Button variant="outline" size="sm" disabled={!users} onClick={() => onShowUsers(role)}>
            {users === 1 ? "Show 1 user" : `Show ${users} users`}
          </Button>
        </div>
        <ul className="flex-1 min-h-0 overflow-y-auto">
          {CAPABILITIES.map((c) => {
            const allowed = c.allows(sample);
            const Icon = allowed ? Check : Minus;
            return (
              <li
                key={c.label}
                className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0"
              >
                <Icon
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0",
                    allowed ? "text-success" : "text-muted-foreground",
                  )}
                />
                <span className="flex-1 min-w-0">
                  <span
                    className={cn("block text-sm font-medium", !allowed && "text-muted-foreground")}
                  >
                    {c.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">{c.detail}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {allowed ? "Allowed" : "Not allowed"}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
