import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ShieldCheck, KeySquare, ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand/Logo";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — TechCatalyst Command Hub" },
      { name: "description", content: "Secure sign in to TechCatalyst Command Hub." },
    ],
  }),
  component: LoginPage,
});

const DEMO_ACCOUNTS = [
  { email: "avery@techcatalyst.co", role: "Super Admin" },
  { email: "jordan@techcatalyst.co", role: "Platform Admin" },
  { email: "sasha@techcatalyst.co", role: "Support Admin" },
  { email: "morgan@techcatalyst.co", role: "Billing Admin" },
];

function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useStore();
  const [email, setEmail] = useState("avery@techcatalyst.co");
  const [password, setPassword] = useState("••••••••••••");
  const [mfaToken, setMfaToken] = useState("");
  const [showMfa, setShowMfa] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);
    if (!result.ok) {
      toast.error(result.error ?? "Sign-in failed");
      return;
    }
    toast.success("Authenticated. Welcome to the Command Hub.");
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden border-r border-border">
        <div className="absolute inset-0 gradient-hero opacity-90" />
        <div className="absolute -top-40 -right-40 size-[600px] rounded-full bg-current/15 blur-[120px]" />
        <div className="absolute bottom-0 -left-20 size-[400px] rounded-full bg-glow/10 blur-[100px]" />

        <div className="relative z-10">
          <Logo />
        </div>

        <div className="relative z-10 space-y-6">
          <div className="flex items-center gap-2 text-[10px] font-mono text-glow uppercase tracking-[0.3em]">
            <span className="size-1.5 rounded-full bg-glow shadow-[0_0_6px_oklch(0.82_0.15_210)]" />
            Command Hub · v1.0
          </div>
          <h1 className="text-5xl font-semibold tracking-tighter leading-[1.05] text-foreground max-w-md">
            One secure portal for the <span className="text-glow">entire</span> TechCatalyst SaaS
            ecosystem.
          </h1>
          <p className="text-muted-foreground max-w-md leading-relaxed">
            Launch internal platforms, manage access, monitor service health, and audit every
            administrative action — all from one operations console.
          </p>

          <div className="grid grid-cols-2 gap-3 max-w-md pt-4">
            {[
              { label: "Service registry", value: "Modular onboarding" },
              { label: "Access control", value: "Role-based" },
              { label: "Audit trail", value: "Immutable log" },
              { label: "Health monitor", value: "Live status" },
            ].map((f) => (
              <div key={f.label} className="rounded-xl border border-border bg-surface/40 p-3">
                <p className="text-[10px] font-mono text-glow uppercase tracking-widest">
                  {f.label}
                </p>
                <p className="text-sm text-foreground mt-1">{f.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-[10px] font-mono text-muted-foreground tracking-widest">
          ENCRYPTION: AES-256-GCM · MFA-READY · TENANT-SCOPED
        </div>
      </div>

      {/* Auth panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="lg:hidden">
            <Logo />
          </div>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Authenticate with your TechCatalyst credentials.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="text-xs font-mono uppercase tracking-widest text-muted-foreground"
              >
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 bg-surface/60 border-border focus-visible:ring-glow/40"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="password"
                  className="text-xs font-mono uppercase tracking-widest text-muted-foreground"
                >
                  Password
                </Label>
                <Link to="/forgot-password" className="text-xs text-glow hover:underline">
                  Forgot?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 bg-surface/60 border-border focus-visible:ring-glow/40"
              />
            </div>

            {showMfa && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label
                  htmlFor="mfa"
                  className="text-xs font-mono uppercase tracking-widest text-muted-foreground flex items-center gap-2"
                >
                  <KeySquare className="size-3" /> MFA Code
                </Label>
                <Input
                  id="mfa"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={mfaToken}
                  onChange={(e) => setMfaToken(e.target.value)}
                  className="h-11 bg-surface/60 border-border font-mono tracking-[0.4em] text-center"
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-foreground text-background hover:bg-glow font-semibold group"
            >
              {loading ? "Authenticating…" : "Sign in to Command Hub"}
              <ArrowRight className="size-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
            </Button>

            <button
              type="button"
              onClick={() => setShowMfa((v) => !v)}
              className="w-full text-xs text-muted-foreground hover:text-glow transition-colors flex items-center justify-center gap-2"
            >
              <ShieldCheck className="size-3" />
              {showMfa ? "Hide MFA prompt" : "Sign in with MFA token"}
            </button>
          </form>

          <div className="rounded-xl border border-border bg-surface/40 p-4 space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-widest text-glow">
              Demo accounts
            </p>
            <div className="space-y-1">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  onClick={() => setEmail(a.email)}
                  className="w-full text-left flex items-center justify-between text-xs px-2 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors"
                >
                  <span className="font-mono text-foreground">{a.email}</span>
                  <span className="text-muted-foreground">{a.role}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground pt-1">
              Any password works in demo mode. Wire Lovable Cloud for real auth.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
