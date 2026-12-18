import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand/Logo";
import { authClient } from "@/lib/auth-client";
import { PASSWORD_MIN_LENGTH } from "@/lib/types";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  validateSearch: z.object({
    token: z.string().optional(),
    invite: z.coerce.string().optional(),
    error: z.string().optional(),
  }),
  head: () => ({ meta: [{ title: "Set password — Command Hub" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const { token, invite, error } = Route.useSearch();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const isInvite = invite === "1";

  const tooShort = password.length > 0 && password.length < PASSWORD_MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;

  if (!token || error) {
    return (
      <Shell>
        <h1 className="text-2xl font-semibold tracking-tight">Link expired</h1>
        <p className="text-sm text-muted-foreground">
          This link is invalid or has expired. Request a new one, or ask an administrator to resend
          your invite.
        </p>
        <Link to="/forgot-password" className="text-sm text-glow hover:underline">
          Request a new link
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (tooShort || mismatch || !password) return;
          setLoading(true);
          const { error: err } = await authClient.resetPassword({ newPassword: password, token });
          setLoading(false);
          if (err) {
            toast.error(err.message ?? "This link is invalid or has expired.");
            return;
          }
          toast.success(isInvite ? "Account activated. Please sign in." : "Password updated.");
          navigate({ to: "/login" });
        }}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isInvite ? "Activate your account" : "Choose a new password"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            At least {PASSWORD_MIN_LENGTH} characters. A short phrase is easier to remember and
            harder to guess.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={tooShort}
            required
            className="h-11 bg-surface/60"
          />
          {tooShort && (
            <p className="text-xs text-destructive">
              Use at least {PASSWORD_MIN_LENGTH} characters.
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={mismatch}
            required
            className="h-11 bg-surface/60"
          />
          {mismatch && <p className="text-xs text-destructive">Passwords don't match.</p>}
        </div>
        <Button
          type="submit"
          disabled={loading || tooShort || mismatch || !password}
          className="w-full h-11 bg-foreground text-background hover:bg-glow"
        >
          <KeyRound className="size-4 mr-2" />
          {loading ? "Saving…" : isInvite ? "Activate account" : "Update password"}
        </Button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-sm space-y-6">
        <Logo />
        {children}
      </div>
    </div>
  );
}
