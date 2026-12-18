import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, UserCog } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { RoleBadge, UserStatusBadge } from "@/components/brand/StatusBadge";
import { useStore } from "@/lib/store";
import {
  ROLE_LABEL,
  canAssignRole,
  canManageUser,
  canManageUsers,
  type UserRole,
} from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/users")({
  head: () => ({ meta: [{ title: "Users — Command Hub" }] }),
  component: UsersPage,
});

function UsersPage() {
  const { profiles, currentUser, inviteUser, resendInvite, updateUser, toggleUserStatus } =
    useStore();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("read_only");

  if (!canManageUsers(currentUser)) {
    return (
      <PageHeader title="Insufficient permissions" description="Platform Admin role required." />
    );
  }

  const filtered = profiles.filter(
    (p) =>
      !search ||
      p.fullName.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Team"
        title="Users"
        description="Manage staff accounts, roles, and access. All changes are audit-logged."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-foreground text-background hover:bg-glow">
                <Plus className="size-4 mr-1" /> Invite user
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-surface border-border">
              <DialogHeader>
                <DialogTitle>Invite a new user</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Full name</Label>
                  <Input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="mt-2 bg-background/40"
                  />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="mt-2 bg-background/40 font-mono"
                  />
                </div>
                <div>
                  <Label>Role</Label>
                  <Select value={newRole} onValueChange={(v) => setNewRole(v as UserRole)}>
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
                        <SelectItem key={r} value={r} disabled={!canAssignRole(currentUser, r)}>
                          {ROLE_LABEL[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (!newName || !newEmail) return toast.error("Name and email required.");
                    void inviteUser(newEmail, newName, newRole).then(
                      (ok) => ok && toast.success("Invitation sent."),
                    );
                    setNewName("");
                    setNewEmail("");
                    setNewRole("read_only");
                    setOpen(false);
                  }}
                  className="bg-foreground text-background hover:bg-glow"
                >
                  Send invitation
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <Card className="bg-surface/60 border-border p-4">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          className="bg-background/40"
        />
      </Card>

      <Card className="bg-surface/60 border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                User
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Role
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Status
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Services
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Last login
              </TableHead>
              <TableHead className="text-right text-[10px] font-mono uppercase tracking-widest">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((p) => (
              <TableRow key={p.id} className="border-border hover:bg-white/[0.02]">
                <TableCell>
                  <p className="font-medium">{p.fullName}</p>
                  <p className="text-xs font-mono text-muted-foreground">{p.email}</p>
                </TableCell>
                <TableCell>
                  <Select
                    value={p.role}
                    disabled={!canManageUser(currentUser, p)}
                    onValueChange={(v) => {
                      void updateUser(p.id, { role: v as UserRole }).then(
                        (ok) => ok && toast.success("Role updated."),
                      );
                    }}
                  >
                    <SelectTrigger className="w-44 bg-background/40 h-8">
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
                        <SelectItem key={r} value={r} disabled={!canAssignRole(currentUser, r)}>
                          {ROLE_LABEL[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <UserStatusBadge status={p.status} />
                </TableCell>
                <TableCell>
                  <span className="text-xs font-mono text-muted-foreground">
                    {p.assignedServiceIds.length}
                  </span>
                </TableCell>
                <TableCell className="text-xs font-mono text-muted-foreground">
                  {p.lastLoginAt ? new Date(p.lastLoginAt).toLocaleDateString() : "—"}
                </TableCell>
                <TableCell className="text-right">
                  {canManageUser(currentUser, p) && p.status === "invited" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void resendInvite(p.id).then((ok) => ok && toast.success("Invite resent."))
                      }
                    >
                      Resend invite
                    </Button>
                  )}
                  {canManageUser(currentUser, p) && p.status !== "invited" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        void toggleUserStatus(p.id).then(
                          (ok) => ok && toast.success("Status updated."),
                        );
                      }}
                    >
                      <UserCog className="size-3.5 mr-1" />
                      {p.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
