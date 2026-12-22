import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const PAGE = 100;

export interface PickerItem {
  id: string;
  title: string;
  subtitle: string;
}

interface PickerListProps<T extends PickerItem> {
  items: T[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  /** Plural noun for the search box and empty state, e.g. "users". */
  noun: string;
  query: string;
  onQueryChange: (q: string) => void;
  filter?: ReactNode;
  /** Right-hand side of a row; only called for rows on screen. */
  renderMeta?: (item: T) => ReactNode;
  /** Ids with unsaved changes, marked with a dot. */
  changedIds?: ReadonlySet<string>;
}

/** Left-hand list of the permissions views: search, filter, pick one. */
export function PickerList<T extends PickerItem>({
  items,
  selectedId,
  onSelect,
  noun,
  query,
  onQueryChange,
  filter,
  renderMeta,
  changedIds,
}: PickerListProps<T>) {
  const [limit, setLimit] = useState(PAGE);

  return (
    <Card className="bg-surface/60 border-border flex flex-col overflow-hidden max-h-96 lg:max-h-none lg:h-full">
      <div className="p-3 space-y-2 border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label={`Search ${noun}`}
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={`Search ${noun}…`}
            className="pl-9 bg-background/40"
          />
        </div>
        {filter}
        <p className="px-1 text-xs text-muted-foreground" aria-live="polite">
          {items.length} {noun}
        </p>
      </div>
      <ul className="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5" aria-label={noun}>
        {items.slice(0, limit).map((item) => {
          const selected = item.id === selectedId;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-glow/10 border-glow/20"
                    : "border-transparent hover:bg-white/[0.03]",
                )}
              >
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{item.title}</span>
                    {changedIds?.has(item.id) && (
                      <span className="size-1.5 shrink-0 rounded-full bg-warning">
                        <span className="sr-only">Unsaved changes</span>
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.subtitle}
                  </span>
                </span>
                {renderMeta && (
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {renderMeta(item)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {items.length === 0 && (
          <li className="px-3 py-8 text-center text-sm text-muted-foreground">No {noun} match.</li>
        )}
        {items.length > limit && (
          <li>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setLimit(limit + PAGE)}
            >
              Show {Math.min(PAGE, items.length - limit)} more
            </Button>
          </li>
        )}
      </ul>
    </Card>
  );
}
