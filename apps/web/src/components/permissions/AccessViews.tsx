import { RoleBadge, ServiceStatusBadge, UserStatusBadge } from "@/components/brand/StatusBadge";
import {
  AccessPanel,
  type AccessGroup,
  type AccessRow,
} from "@/components/permissions/AccessPanel";
import { PickerList } from "@/components/permissions/PickerList";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES, accessCell, hasAccess, type AccessCell, type AccessDraft } from "@/lib/access";
import {
  ROLE_LABEL,
  canManageUser,
  serviceAccessBasis,
  type Profile,
  type Service,
  type UserRole,
} from "@/lib/types";

function groupRows(rows: { group: string; row: AccessRow }[]): AccessGroup[] {
  const groups = new Map<string, AccessRow[]>();
  for (const { group, row } of rows) {
    const existing = groups.get(group);
    if (existing) existing.push(row);
    else groups.set(group, [row]);
  }
  return [...groups].map(([label, grouped]) => ({ label, rows: grouped }));
}

const matches = (query: string, ...fields: string[]) =>
  fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());

interface AccessViewProps {
  people: Profile[];
  services: Service[];
  actor: Profile | null;
  draft: AccessDraft;
  changedIds: ReadonlySet<string>;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (q: string) => void;
  onSet: (cells: AccessCell[], grant: boolean) => void;
}

export function UsersView({
  people,
  services,
  actor,
  draft,
  changedIds,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  role,
  onRoleChange,
  onSet,
}: AccessViewProps & {
  role: UserRole | undefined;
  onRoleChange: (role: UserRole | undefined) => void;
}) {
  const items = people
    .filter((p) => (!role || p.role === role) && matches(query, p.fullName, p.email))
    .map((p) => ({ id: p.id, title: p.fullName, subtitle: ROLE_LABEL[p.role], user: p }));
  const user = people.find((p) => p.id === selectedId) ?? items[0]?.user;

  const rows = !user
    ? []
    : [...services]
        .sort(
          (a, b) =>
            a.category.localeCompare(b.category) ||
            a.name.localeCompare(b.name, undefined, { numeric: true }),
        )
        .map((s) => ({
          group: s.category,
          row: {
            cell: accessCell(actor, user, s, draft),
            title: s.name,
            subtitle: s.description,
            badge: s.status !== "active" && <ServiceStatusBadge status={s.status} />,
          },
        }));

  const notice =
    !user || canManageUser(actor, user)
      ? undefined
      : user.id === actor?.id
        ? "You can't change your own access. Ask another admin."
        : "Only a Super Admin can change this user's access.";

  return (
    <>
      <PickerList
        items={items}
        selectedId={user?.id}
        onSelect={onSelect}
        noun="users"
        query={query}
        onQueryChange={onQueryChange}
        changedIds={changedIds}
        renderMeta={({ user: p }) => {
          const n = services.filter((s) => hasAccess(serviceAccessBasis(p, s))).length;
          return n === services.length ? "All services" : `${n} of ${services.length}`;
        }}
        filter={
          <Select
            value={role ?? "all"}
            onValueChange={(v) => onRoleChange(v === "all" ? undefined : (v as UserRole))}
          >
            <SelectTrigger className="bg-background/40" aria-label="Filter by role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {user && (
        <AccessPanel
          key={user.id}
          header={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex-1 min-w-48">
                <h2 className="text-lg font-semibold">{user.fullName}</h2>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
              <RoleBadge role={user.role} />
              {user.status !== "active" && <UserStatusBadge status={user.status} />}
            </div>
          }
          notice={notice}
          groups={groupRows(rows)}
          noun="services"
          onSet={onSet}
        />
      )}
    </>
  );
}

export function ServicesView({
  people,
  services,
  actor,
  draft,
  changedIds,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  onSet,
}: AccessViewProps) {
  const items = services
    .filter((s) => matches(query, s.name, s.category, ...s.tags))
    .map((s) => ({ id: s.id, title: s.name, subtitle: s.category, service: s }));
  const service = services.find((s) => s.id === selectedId) ?? items[0]?.service;

  const rows = !service
    ? []
    : ROLES.flatMap((r) =>
        people
          .filter((p) => p.role === r)
          .map((p) => ({
            group: ROLE_LABEL[r],
            row: {
              cell: accessCell(actor, p, service, draft),
              title: p.fullName,
              subtitle: p.email,
              badge: p.status !== "active" && <UserStatusBadge status={p.status} />,
            },
          })),
      );

  // Roles this service can be granted to come first; the rest are only for reference.
  const grantable = (g: AccessGroup) =>
    g.rows.some(({ cell }) => cell.basis === "assigned" || cell.basis === "unassigned");
  const all = groupRows(rows);
  const groups = [...all.filter(grantable), ...all.filter((g) => !grantable(g))];

  return (
    <>
      <PickerList
        items={items}
        selectedId={service?.id}
        onSelect={onSelect}
        noun="services"
        query={query}
        onQueryChange={onQueryChange}
        changedIds={changedIds}
        renderMeta={({ service: s }) => {
          const n = people.filter((p) => hasAccess(serviceAccessBasis(p, s))).length;
          return `${n} ${n === 1 ? "user" : "users"}`;
        }}
      />
      {service && (
        <AccessPanel
          key={service.id}
          header={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex-1 min-w-48">
                <h2 className="text-lg font-semibold">{service.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {service.accessType === "admin_only"
                    ? "Platform Admins only"
                    : `Minimum role: ${ROLE_LABEL[service.requiredRole]}`}
                </p>
              </div>
              {service.status !== "active" && <ServiceStatusBadge status={service.status} />}
            </div>
          }
          groups={groups}
          noun="users"
          onSet={onSet}
        />
      )}
    </>
  );
}
