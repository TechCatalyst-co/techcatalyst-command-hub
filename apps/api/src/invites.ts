import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import type { Auth } from "./auth";
import { inviteEmail } from "./emails";
import type { Mailer } from "./mailer";

export const INVITE_TTL_HOURS = 72;

/**
 * Issues a one-time "set your password" token for an invited user. It reuses
 * Better Auth's reset-password verification record, so the web app completes
 * the invite with the standard /reset-password endpoint.
 */
export async function sendInvite(opts: {
  auth: Auth;
  db: Db;
  mailer: Mailer;
  webUrl: string;
  user: { id: string; email: string };
  inviterName: string;
  tenantName: string;
}) {
  const ctx = await opts.auth.$context;
  const token = randomBytes(24).toString("base64url");
  await ctx.internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: opts.user.id,
    expiresAt: new Date(Date.now() + INVITE_TTL_HOURS * 3600_000),
  });
  const url = `${opts.webUrl}/reset-password?token=${encodeURIComponent(token)}&invite=1`;
  await opts.mailer.send(
    inviteEmail(opts.user.email, {
      inviterName: opts.inviterName,
      tenantName: opts.tenantName,
      url,
      expiresHours: INVITE_TTL_HOURS,
    }),
  );
}
