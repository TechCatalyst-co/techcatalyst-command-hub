import { useNavigate } from "@tanstack/react-router";
import { Bell, LogOut, Search } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/brand/StatusBadge";
import { canManageSettings } from "@/lib/types";
import { useStore } from "@/lib/store";

export function AppHeader() {
  const navigate = useNavigate();
  const { currentUser, signOut, notifications } = useStore();
  const [query, setQuery] = useState("");
  const unread = notifications.filter((n) => !n.isRead).length;

  if (!currentUser) return null;
  const initials = currentUser.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-16 sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-xl flex items-center px-6 gap-4">
      <div className="flex items-center gap-2 text-[10px] font-mono text-glow uppercase tracking-[0.2em]">
        <span className="size-1.5 rounded-full bg-success animate-pulse shadow-[0_0_6px_oklch(0.72_0.17_160)]" />
        <span className="opacity-60">Cluster</span>
        <span>OPS-PRIMARY-01</span>
      </div>

      <div className="flex-1 max-w-md mx-auto">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search services, users, audit events…"
            className="pl-9 h-9 bg-surface/60 border-border focus-visible:ring-glow/30"
          />
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => navigate({ to: "/notifications" })}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-alert shadow-[0_0_6px_oklch(0.68_0.22_15)]" />
        )}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-3 pl-3 pr-1.5 py-1.5 rounded-full hover:bg-white/[0.04] transition-colors">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-medium text-foreground leading-tight">
                {currentUser.fullName}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground leading-tight">
                {currentUser.email}
              </p>
            </div>
            <Avatar className="size-8 ring-1 ring-glow/30">
              <AvatarFallback className="bg-current text-glow-foreground text-xs font-mono font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 bg-surface-elevated border-border">
          <DropdownMenuLabel className="flex flex-col gap-2">
            <span className="text-sm">{currentUser.fullName}</span>
            <RoleBadge role={currentUser.role} />
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate({ to: "/account" })}>
            Account security
          </DropdownMenuItem>
          {canManageSettings(currentUser) && (
            <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
              Tenant settings
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-alert focus:text-alert"
            onClick={() => {
              // The app layout redirects to /login once the session is cleared.
              void signOut();
            }}
          >
            <LogOut className="size-4 mr-2" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
