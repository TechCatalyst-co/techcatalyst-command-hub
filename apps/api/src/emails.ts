import type { Email } from "./mailer";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

function layout(title: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#0b1220;font-family:Segoe UI,Arial,sans-serif;color:#e5e9f0">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table width="520" cellpadding="0" cellspacing="0" style="background:#111a2e;border:1px solid #23304d;border-radius:12px;padding:32px">
<tr><td style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#7aa2ff">TechCatalyst Command Center</td></tr>
<tr><td style="padding-top:12px;font-size:22px;font-weight:600">${esc(title)}</td></tr>
<tr><td style="padding-top:12px;font-size:14px;line-height:1.6;color:#b8c2d6">${body}</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(cta.url)}" style="display:inline-block;background:#2f5bea;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${esc(cta.label)}</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#7d889e">If you didn't expect this email, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`;
}

export function inviteEmail(
  to: string,
  opts: { inviterName: string; tenantName: string; url: string; expiresHours: number },
): Email {
  const intro = `${opts.inviterName} invited you to the ${opts.tenantName} Command Center.`;
  return {
    to,
    subject: `You're invited to the ${opts.tenantName} Command Center`,
    html: layout(
      "Set up your account",
      `${esc(intro)} Choose a password to activate your account. This link expires in ${opts.expiresHours} hours.`,
      { label: "Set password", url: opts.url },
    ),
    text: `${intro}\n\nSet your password (expires in ${opts.expiresHours} hours):\n${opts.url}\n`,
  };
}

export function resetPasswordEmail(to: string, opts: { url: string }): Email {
  return {
    to,
    subject: "Reset your Command Center password",
    html: layout(
      "Reset your password",
      "We received a request to reset your password. This link expires in 1 hour.",
      { label: "Reset password", url: opts.url },
    ),
    text: `Reset your password (expires in 1 hour):\n${opts.url}\n`,
  };
}
