import { useId, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { hasAccess, type AccessCell } from "@/lib/access";
import { ROLE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE = 100;

export interface AccessRow {
  cell: AccessCell;
  title: string;
  subtitle: string;
  badge?: ReactNode;
}

export interface AccessGroup {
  label: string;
  rows: AccessRow[];
}

interface AccessPanelProps {
  header: ReactNode;
  /** Explains why nothing here can be edited, when that is the case. */
  notice?: string;
  groups: AccessGroup[];
  /** Plural noun for the search box and empty state. */
  noun: string;
  onSet: (cells: AccessCell[], grant: boolean) => void;
}

function reason({ basis, saved, user, service }: AccessCell): string | null {
  switch (basis) {
    case "role":
      return `Included with ${ROLE_LABEL[user.role]}`;
    case "admin_only":
      return saved ? "Assigned, but limited to Platform Admins" : "Platform Admins only";
    case "role_too_low":
      return saved
        ? `Assigned, but needs ${ROLE_LABEL[service.requiredRole]}`
        : `Needs ${ROLE_LABEL[service.requiredRole]}`;
    default:
      return null;
  }
}

/** Right-hand side of the access views: grouped rows with single and bulk edits. */
export function AccessPanel({ header, notice, groups, noun, onSet }: AccessPanelProps) {
  const [query, setQuery] = useState("");
  const [show, setShow] = useState("all");
  const [limit, setLimit] = useState(PAGE);

  const q = query.trim().toLowerCase();
  // Filters look at saved access, so a row stays put while it is being changed.
  const matching = groups
    .map((g) => ({
      ...g,
      rows: g.rows.filter(
        ({ cell, title, subtitle }) =>
          (!q || `${title} ${subtitle} ${g.label}`.toLowerCase().includes(q)) &&
          (show === "all" || hasAccess(cell.basis) === (show === "granted")),
      ),
    }))
    .filter((g) => g.rows.length > 0);
  const total = matching.reduce((n, g) => n + g.rows.length, 0);

  const visible = matching
    .map((g, i) => {
      const before = matching.slice(0, i).reduce((n, prev) => n + prev.rows.length, 0);
      return { ...g, shown: g.rows.slice(0, Math.max(0, limit - before)) };
    })
    .filter((g) => g.shown.length > 0);

  return (
    <Card className="bg-surface/60 border-border flex flex-col overflow-hidden lg:h-full">
      <div className="p-4 space-y-4 border-b border-border">
        {header}
        {notice && <p className="text-sm text-warning">{notice}</p>}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label={`Filter ${noun}`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder={`Filter ${noun}…`}
              className="pl-9 bg-background/40"
            />
          </div>
          <Select
            value={show}
            onValueChange={(v) => {
              setShow(v);
              setLimit(PAGE);
            }}
          >
            <SelectTrigger className="sm:w-44 bg-background/40" aria-label="Filter by access">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All {noun}</SelectItem>
              <SelectItem value="granted">Has access</SelectItem>
              <SelectItem value="none">No access</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {visible.map((g) => (
          <AccessGroupSection key={g.label} group={g} shown={g.shown} onSet={onSet} />
        ))}
        {total === 0 && (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground">No {noun} match.</p>
        )}
        {total > limit && (
          <div className="p-3">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setLimit(limit + PAGE)}
            >
              Show {Math.min(PAGE, total - limit)} more of {total}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function AccessGroupSection({
  group,
  shown,
  onSet,
}: {
  group: AccessGroup;
  shown: AccessRow[];
  onSet: AccessPanelProps["onSet"];
}) {
  // Bulk actions cover every matching row, including those past "Show more",
  // so the buttons say how many they will change.
  const cells = group.rows.map((r) => r.cell);
  const grantable = cells.filter(
    (c) => c.editable && !c.wanted && (c.basis === "assigned" || c.basis === "unassigned"),
  );
  const removable = cells.filter((c) => c.editable && c.wanted);

  return (
    <section aria-label={group.label}>
      <div className="sticky top-0 z-10 flex items-center gap-2 min-h-11 px-4 py-1.5 bg-surface-elevated border-b border-border">
        <h3 className="text-sm font-semibold">{group.label}</h3>
        <span className="flex-1 text-xs text-muted-foreground tabular-nums">
          {group.rows.length}
        </span>
        {grantable.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onSet(grantable, true)}>
            Grant {grantable.length}
            <span className="sr-only"> in {group.label}</span>
          </Button>
        )}
        {removable.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onSet(removable, false)}>
            Remove {removable.length}
            <span className="sr-only"> in {group.label}</span>
          </Button>
        )}
      </div>
      <ul>
        {shown.map((row) => (
          <AccessRowItem key={row.cell.key} row={row} onSet={onSet} />
        ))}
      </ul>
    </section>
  );
}

function AccessRowItem({ row, onSet }: { row: AccessRow; onSet: AccessPanelProps["onSet"] }) {
  const id = useId();
  const { cell, title, subtitle, badge } = row;
  const changed = cell.wanted !== cell.saved;
  const note = reason(cell);

  return (
    <li
      className={cn(
        "border-b border-border last:border-0",
        changed ? "bg-warning/5" : cell.editable && "hover:bg-white/[0.02]",
      )}
    >
      <label
        htmlFor={id}
        className={cn("flex items-center gap-3 px-4 py-2.5", cell.editable && "cursor-pointer")}
      >
        <Checkbox
          id={id}
          className="rounded-[4px]"
          checked={cell.wanted || cell.basis === "role"}
          disabled={!cell.editable}
          onCheckedChange={() => onSet([cell], !cell.wanted)}
        />
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{title}</span>
            {badge}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
        </span>
        <span className="shrink-0 text-right text-xs">
          {changed ? (
            <span className="text-warning">
              {cell.wanted ? "Will be granted" : "Will be removed"}
            </span>
          ) : (
            note && <span className="text-muted-foreground">{note}</span>
          )}
        </span>
      </label>
    </li>
  );
}
