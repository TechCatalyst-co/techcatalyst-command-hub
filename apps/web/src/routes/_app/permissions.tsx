import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/layout/PageHeader";
import { ServicesView, UsersView } from "@/components/permissions/AccessViews";
import { RolesView } from "@/components/permissions/RolesView";
import { SaveBar } from "@/components/permissions/SaveBar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ROLES,
  accessKey,
  pendingChanges,
  withAccess,
  type AccessCell,
  type AccessDraft,
} from "@/lib/access";
import { useStore } from "@/lib/store";
import { canManageUsers, type UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

const VIEWS = ["users", "services", "roles"] as const;

interface PermissionsSearch {
  view?: (typeof VIEWS)[number];
  id?: string;
  role?: UserRole;
}

export const Route = createFileRoute("/_app/permissions")({
  // The view, the selected item and the role filter are in the URL so they can be linked to.
  validateSearch: z.object({
    view: z.enum(VIEWS).optional().catch(undefined),
    id: z.string().optional().catch(undefined),
    role: z
      .enum(ROLES as [UserRole, ...UserRole[]])
      .optional()
      .catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Permissions — Command Hub" }] }),
  component: PermissionsPage,
});

const EMPTY_DRAFT: AccessDraft = new Map();

function PermissionsPage() {
  const { currentUser } = useStore();
  if (!canManageUsers(currentUser)) {
    return (
      <PageHeader title="Insufficient permissions" description="Platform Admin role required." />
    );
  }
  return <PermissionsEditor />;
}

function PermissionsEditor() {
  const { profiles, services, currentUser, saveServiceAccess } = useStore();
  const { view = "users", id, role } = Route.useSearch();
  const navigate = Route.useNavigate();
  // The router's scroll restoration would carry one pane's scroll position over
  // to the next item's pane, so moves within this page opt out of it.
  const setSearch = (search: PermissionsSearch, replace = false) =>
    void navigate({ search, replace, resetScroll: false });
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const people = useMemo(() => profiles.filter((p) => p.status !== "disabled"), [profiles]);
  const pending = useMemo(() => pendingChanges(draft, people, services), [draft, people, services]);
  const dirty = pending.length > 0;

  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => dirty && current.pathname !== next.pathname,
    enableBeforeUnload: dirty,
    withResolver: true,
  });

  const select = (nextId: string) => setSearch({ view, role, id: nextId }, true);
  const setAccess = (cells: AccessCell[], grant: boolean) => {
    if (!saving) setDraft((d) => withAccess(d, cells, grant));
  };

  const save = async () => {
    setSaving(true);
    const failed = await saveServiceAccess(
      pending.map(({ userId, serviceId, grant }) => ({ userId, serviceId, grant })),
    );
    // Anything that failed stays in the draft to retry.
    setDraft(new Map(failed.map((c) => [accessKey(c.userId, c.serviceId), c.grant])));
    if (failed.length === 0) {
      toast.success(pending.length === 1 ? "Access updated." : `${pending.length} changes saved.`);
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Access control"
        title="Permissions"
        description="Choose who can open which services. Platform Admins and above reach every service their role allows; everyone else needs access granted here."
        className="mb-4"
      />

      <Tabs
        value={view}
        onValueChange={(v) => {
          setQuery("");
          setSearch({ view: v as (typeof VIEWS)[number] });
        }}
      >
        <TabsList aria-label="Permissions view">
          <TabsTrigger value="users">By user</TabsTrigger>
          <TabsTrigger value="services">By service</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>
      </Tabs>

      <div
        className={cn(
          "grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)] lg:min-h-[28rem]",
          // Leave room for the save bar so it never covers the last rows.
          dirty ? "lg:h-[calc(100dvh-24.75rem)]" : "lg:h-[calc(100dvh-20rem)]",
        )}
      >
        {view === "users" && (
          <UsersView
            people={people}
            services={services}
            actor={currentUser}
            draft={draft}
            changedIds={new Set(pending.map((c) => c.userId))}
            selectedId={id}
            onSelect={select}
            query={query}
            onQueryChange={setQuery}
            role={role}
            onRoleChange={(r) => setSearch({ view, id, role: r }, true)}
            onSet={setAccess}
          />
        )}
        {view === "services" && (
          <ServicesView
            people={people}
            services={services}
            actor={currentUser}
            draft={draft}
            changedIds={new Set(pending.map((c) => c.serviceId))}
            selectedId={id}
            onSelect={select}
            query={query}
            onQueryChange={setQuery}
            onSet={setAccess}
          />
        )}
        {view === "roles" && (
          <RolesView
            profiles={people}
            services={services}
            selectedId={id}
            onSelect={select}
            query={query}
            onQueryChange={setQuery}
            onShowUsers={(r) => {
              setQuery("");
              setSearch({ view: "users", role: r });
            }}
          />
        )}
      </div>

      <SaveBar
        pending={pending}
        saving={saving}
        onUndo={(key) =>
          setDraft((d) => {
            const next = new Map(d);
            next.delete(key);
            return next;
          })
        }
        onDiscard={() => setDraft(EMPTY_DRAFT)}
        onSave={() => void save()}
      />

      <AlertDialog open={blocker.status === "blocked"}>
        <AlertDialogContent className="bg-surface border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending.length === 1
                ? "1 access change hasn't been saved and will be lost."
                : `${pending.length} access changes haven't been saved and will be lost.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => blocker.reset?.()}>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={() => blocker.proceed?.()}>
              Leave and discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
