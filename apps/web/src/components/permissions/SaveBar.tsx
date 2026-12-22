import { Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { PendingChange } from "@/lib/access";

const REVIEW_LIMIT = 200;

interface SaveBarProps {
  pending: PendingChange[];
  saving: boolean;
  onUndo: (key: string) => void;
  onDiscard: () => void;
  onSave: () => void;
}

/** Fixed to the bottom of the page while there are unsaved access changes. */
export function SaveBar({ pending, saving, onUndo, onDiscard, onSave }: SaveBarProps) {
  if (pending.length === 0) return null;
  const users = new Set(pending.map((c) => c.userId)).size;
  const granted = pending.filter((c) => c.grant).length;

  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-3 shadow-elevated"
    >
      <p className="flex-1 min-w-56 text-sm" aria-live="polite">
        <span className="font-semibold">
          {pending.length} unsaved {pending.length === 1 ? "change" : "changes"}
        </span>{" "}
        <span className="text-muted-foreground">
          for {users} {users === 1 ? "user" : "users"}: {granted} to grant,{" "}
          {pending.length - granted} to remove
        </span>
      </p>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" disabled={saving}>
            Review
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-96 max-w-[calc(100vw-2rem)] max-h-80 overflow-y-auto p-2 bg-surface-elevated border-border"
        >
          <ul>
            {pending.slice(0, REVIEW_LIMIT).map((c) => (
              <li key={c.key} className="flex items-center gap-2 px-2 py-1.5">
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm">{c.user.fullName}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {c.grant ? "Grant" : "Remove"} {c.service.name}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Undo ${c.service.name} for ${c.user.fullName}`}
                  onClick={() => onUndo(c.key)}
                >
                  <Undo2 className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
          {pending.length > REVIEW_LIMIT && (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              And {pending.length - REVIEW_LIMIT} more.
            </p>
          )}
        </PopoverContent>
      </Popover>
      <Button variant="outline" size="sm" disabled={saving} onClick={onDiscard}>
        Discard
      </Button>
      <Button
        size="sm"
        disabled={saving}
        onClick={onSave}
        className="bg-foreground text-background hover:bg-glow"
      >
        {saving && <Loader2 className="size-3.5 mr-1 animate-spin" />}
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}
