import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand/Logo";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [{ title: "Reset password — Command Hub" }],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-sm space-y-8">
        <Logo />
        {!sent ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              const { error } = await authClient.requestPasswordReset({ email });
              setLoading(false);
              // Same response whether or not the account exists.
              if (error?.status === 429) {
                toast.error("Too many requests. Please wait a few minutes.");
                return;
              }
              setSent(true);
            }}
            className="space-y-6"
          >
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
              <p className="text-sm text-muted-foreground mt-1">
                We'll email you a secure recovery link.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 bg-surface/60"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-foreground text-background hover:bg-glow"
            >
              {loading ? "Sending…" : "Send recovery link"}
            </Button>
          </form>
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto size-12 rounded-full bg-glow/10 border border-glow/20 flex items-center justify-center">
              <Mail className="size-5 text-glow" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
            <p className="text-sm text-muted-foreground">
              If <span className="text-foreground font-mono">{email}</span> matches an account, a
              recovery link is on its way.
            </p>
          </div>
        )}
        <Link
          to="/login"
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-glow transition-colors"
        >
          <ArrowLeft className="size-3" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}
