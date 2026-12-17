import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { useStore } from "@/lib/store";
import { canViewAuditLogs } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/audit")({
  head: () => ({ meta: [{ title: "Audit Logs — Command Hub" }] }),
  component: AuditPage,
});

function AuditPage() {
  const { auditLogs, auditCursor, loadMoreAudit, reloadAudit, currentUser } = useStore();
  const allowed = canViewAuditLogs(currentUser);
  useEffect(() => {
    if (allowed) void reloadAudit();
  }, [allowed, reloadAudit]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  if (!canViewAuditLogs(currentUser)) {
    return (
      <PageHeader
        title="Insufficient permissions"
        description="Support Admin role or higher required."
      />
    );
  }

  const filtered = auditLogs.filter((l) => {
    if (statusFilter !== "all" && l.status !== statusFilter) return false;
    if (
      search &&
      !`${l.action} ${l.userName} ${l.targetLabel ?? ""} ${l.details ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
      return false;
    return true;
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Security trail"
        title="Audit Logs"
        description="Append-only record of sign-ins, launches and every administrative action, written by the API."
      />

      <Card className="bg-surface/60 border-border p-4 flex flex-col md:flex-row gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search action, user, target…"
          className="flex-1 bg-background/40 font-mono"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-44 bg-background/40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="failure">Failure</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      <Card className="bg-surface/60 border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Timestamp
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                User
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Action
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Target
              </TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">IP</TableHead>
              <TableHead className="text-[10px] font-mono uppercase tracking-widest">
                Status
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((log) => (
              <TableRow key={log.id} className="border-border hover:bg-white/[0.02]">
                <TableCell className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </TableCell>
                <TableCell className="text-sm">{log.userName ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs text-glow">{log.action}</TableCell>
                <TableCell className="text-xs">
                  <span className="text-muted-foreground">{log.targetType}</span>
                  {log.targetLabel && <span className="text-foreground"> · {log.targetLabel}</span>}
                  {log.details && (
                    <p className="text-muted-foreground text-[10px] mt-0.5">{log.details}</p>
                  )}
                </TableCell>
                <TableCell className="text-xs font-mono text-muted-foreground">
                  {log.ipAddress ?? "—"}
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "text-[10px] font-mono font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border",
                      log.status === "success" && "bg-success/10 text-success border-success/20",
                      log.status === "warning" && "bg-warning/10 text-warning border-warning/20",
                      log.status === "failure" && "bg-alert/10 text-alert border-alert/20",
                    )}
                  >
                    {log.status}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {auditCursor && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => void loadMoreAudit()}>
            Load older entries
          </Button>
        </div>
      )}
    </div>
  );
}
