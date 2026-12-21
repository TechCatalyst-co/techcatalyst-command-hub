import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { RoleBadge } from "@/components/brand/StatusBadge";
import { authClient } from "@/lib/auth-client";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/account")({
  head: () => ({ meta: [{ title: "Account security — Command Hub" }] }),
  component: AccountPage,
});

type Step = "idle" | "password" | "scan";

function AccountPage() {
  const { currentUser, session, refresh } = useStore();
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const enabled = Boolean(currentUser?.twoFactorEnabled);

  if (!currentUser) return null;

  async function startEnable(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (error || !data || data.method !== "totp") {
      toast.error(error?.message ?? "Couldn't start setup. Check your password.");
      return;
    }
    const uri = data.totpURI;
    setSecret(new URL(uri).searchParams.get("secret"));
    setQr(await QRCode.toDataURL(uri, { margin: 1, width: 200 }));
    setBackupCodes(data.backupCodes ?? []);
    setPassword("");
    setStep("scan");
  }

  async function confirmCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code: code.trim() });
    setBusy(false);
    if (error) {
      toast.error(error.message ?? "That code didn't work. Try the next one.");
      return;
    }
    toast.success("Two-factor authentication is on.");
    setStep("idle");
    setCode("");
    await refresh();
  }

  async function disable(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await authClient.twoFactor.disable({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message ?? "Couldn't turn off two-factor authentication.");
      return;
    }
    toast.success("Two-factor authentication is off.");
    setPassword("");
    setStep("idle");
    await refresh();
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <PageHeader
        eyebrow="Account"
        title="Account security"
        description={`${currentUser.fullName} · ${currentUser.email}`}
        actions={<RoleBadge role={currentUser.role} />}
      />

      {session === "mfa_enrolment_required" && (
        <Card className="bg-warning/5 border-warning/20 p-4 text-sm text-warning flex gap-3">
          <ShieldAlert className="size-4 mt-0.5 shrink-0" />
          Your role requires two-factor authentication. Set it up below to continue to the hub.
        </Card>
      )}

      <Card className="bg-surface/60 border-border p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-medium">Authenticator app (TOTP)</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Use 1Password, Google Authenticator, Authy or similar to generate sign-in codes.
            </p>
          </div>
          <span
            className={
              enabled
                ? "text-xs font-mono uppercase tracking-widest text-success flex items-center gap-1"
                : "text-xs font-mono uppercase tracking-widest text-muted-foreground"
            }
          >
            {enabled && <ShieldCheck className="size-3.5" />}
            {enabled ? "On" : "Off"}
          </span>
        </div>

        {!enabled && step === "idle" && (
          <Button onClick={() => setStep("password")} className="bg-foreground text-background">
            Set up two-factor authentication
          </Button>
        )}

        {step === "password" && (
          <form onSubmit={enabled ? disable : startEnable} className="space-y-3">
            <Label htmlFor="pw">Confirm your password</Label>
            <PasswordInput
              id="pw"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-background/40"
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} className="bg-foreground text-background">
                {enabled ? "Turn off" : "Continue"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setStep("idle")}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        {step === "scan" && (
          <form onSubmit={confirmCode} className="space-y-4">
            <p className="text-sm">
              1. Scan this code with your authenticator app, or enter the key manually.
            </p>
            {qr && (
              <img src={qr} alt="Authenticator QR code" className="rounded-md bg-white p-2 w-48" />
            )}
            {secret && (
              <p className="font-mono text-xs break-all text-muted-foreground">{secret}</p>
            )}
            {backupCodes.length > 0 && (
              <div>
                <p className="text-sm">
                  2. Save these backup codes somewhere safe. Each works once if you lose your
                  device.
                </p>
                <pre className="mt-2 rounded-md bg-background/60 p-3 font-mono text-xs grid grid-cols-2 gap-1">
                  {backupCodes.join("\n")}
                </pre>
              </div>
            )}
            <Label htmlFor="code">{backupCodes.length ? "3" : "2"}. Enter the 6-digit code</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              className="bg-background/40 font-mono tracking-[0.4em] text-center w-48"
            />
            <Button type="submit" disabled={busy} className="bg-foreground text-background">
              Turn on
            </Button>
          </form>
        )}

        {enabled && step === "idle" && (
          <Button variant="outline" onClick={() => setStep("password")}>
            Turn off two-factor authentication
          </Button>
        )}
      </Card>
    </div>
  );
}
