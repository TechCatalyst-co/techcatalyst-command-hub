import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { PASSWORD_MIN_LENGTH } from "@techcatalyst/shared";
import type { Db, MongoClient } from "mongodb";
import type { Logger } from "pino";
import { writeAudit } from "./audit";
import { resetPasswordEmail } from "./emails";
import type { Env } from "./env";
import type { Mailer } from "./mailer";
import { findUserByEmail, findUserById, users } from "./users";

export interface AuthDeps {
  env: Pick<Env, "NODE_ENV" | "API_URL" | "BETTER_AUTH_SECRET" | "WEB_ORIGINS">;
  db: Db;
  client: MongoClient;
  mailer: Mailer;
  logger: Logger;
}

const ipOf = (headers: Headers | undefined) => headers?.get("x-client-ip") ?? undefined;
const uaOf = (headers: Headers | undefined) =>
  headers?.get("user-agent")?.slice(0, 256) ?? undefined;
const GENERIC_LOGIN_ERROR = "Invalid email or password";

export function createAuth({ env, db, client, mailer, logger }: AuthDeps) {
  const prod = env.NODE_ENV === "production";
  const webUrl = env.WEB_ORIGINS[0]!;

  return betterAuth({
    appName: "TechCatalyst Command Center",
    baseURL: env.API_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: env.WEB_ORIGINS,
    database: mongodbAdapter(db, { client }),

    emailAndPassword: {
      enabled: true,
      // Accounts are created by admins through invites only.
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        const record = await findUserById(db, user.id);
        if (!record || record.status === "suspended" || record.status === "disabled") return;
        const url = `${webUrl}/reset-password?token=${encodeURIComponent(token)}`;
        await mailer.send(resetPasswordEmail(user.email, { url }));
      },
      onPasswordReset: async ({ user }, request) => {
        const record = await findUserById(db, user.id);
        if (!record) return;
        const activating = record.status === "invited";
        await users(db).updateOne(
          { _id: record._id },
          {
            $set: activating ? { status: "active", emailVerified: true } : { emailVerified: true },
          },
        );
        await writeAudit(db, {
          tenantId: record.tenantId,
          actor: { id: user.id, name: record.name },
          action: activating ? "user.activated" : "user.password_reset",
          targetType: "user",
          targetId: user.id,
          targetLabel: record.email,
          ipAddress: ipOf(request?.headers),
          userAgent: uaOf(request?.headers),
        });
      },
    },

    user: {
      additionalFields: {
        tenantId: { type: "string", required: false, input: false },
        role: { type: "string", required: false, input: false, defaultValue: "read_only" },
        status: { type: "string", required: false, input: false, defaultValue: "invited" },
        lastLoginAt: { type: "date", required: false, input: false },
      },
      changeEmail: { enabled: false },
      deleteUser: { enabled: false },
    },

    session: {
      expiresIn: 60 * 60 * 12, // 12 hours
      updateAge: 60 * 60, // refresh at most hourly
      freshAge: 60 * 15, // sensitive actions need a sign-in within 15 minutes
    },

    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/two-factor/*": { window: 60, max: 5 },
        "/request-password-reset": { window: 300, max: 3 },
        "/reset-password": { window: 60, max: 5 },
      },
    },

    advanced: {
      cookiePrefix: "tc_cc",
      useSecureCookies: prod,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: prod },
      // Set by our own middleware from a header the client cannot forge.
      ipAddress: { ipAddressHeaders: ["x-client-ip"] },
    },

    plugins: [twoFactor({ issuer: "TechCatalyst Command Center" })],

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const email = String(ctx.body?.email ?? "").toLowerCase();
        const record = email ? await findUserByEmail(db, email) : null;
        // Same message as a wrong password so account state isn't revealed.
        if (record && record.status !== "active") {
          await writeAudit(db, {
            tenantId: record.tenantId,
            actor: { id: record._id.toHexString(), name: record.name },
            action: "user.login_failed",
            targetType: "session",
            status: "failure",
            details: `Account ${record.status}`,
            ipAddress: ipOf(ctx.headers),
            userAgent: uaOf(ctx.headers),
          });
          throw new APIError("UNAUTHORIZED", { message: GENERIC_LOGIN_ERROR });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        const returned = ctx.context.returned;
        if (ctx.path === "/sign-in/email" && returned instanceof APIError) {
          const email = String(ctx.body?.email ?? "").toLowerCase();
          const record = email ? await findUserByEmail(db, email) : null;
          if (!record) {
            logger.warn({ ip: ipOf(ctx.headers) }, "sign-in failed for unknown email");
            return;
          }
          if (record.status !== "active") return; // already audited in before hook
          await writeAudit(db, {
            tenantId: record.tenantId,
            actor: { id: record._id.toHexString(), name: record.name },
            action: "user.login_failed",
            targetType: "session",
            status: "failure",
            details: returned.status === "TOO_MANY_REQUESTS" ? "Rate limited" : "Wrong password",
            ipAddress: ipOf(ctx.headers),
            userAgent: uaOf(ctx.headers),
          });
        }
        if (ctx.path === "/two-factor/disable" && !(returned instanceof APIError)) {
          const session = ctx.context.session;
          const record = session ? await findUserById(db, session.user.id) : null;
          if (record) {
            await writeAudit(db, {
              tenantId: record.tenantId,
              actor: { id: session!.user.id, name: record.name },
              action: "user.mfa_disabled",
              targetType: "user",
              targetId: session!.user.id,
              targetLabel: record.email,
              status: "warning",
              ipAddress: ipOf(ctx.headers),
              userAgent: uaOf(ctx.headers),
            });
          }
        }
        if (ctx.path === "/sign-out") {
          const session = ctx.context.session;
          const record = session ? await findUserById(db, session.user.id) : null;
          if (record) {
            await writeAudit(db, {
              tenantId: record.tenantId,
              actor: { id: session!.user.id, name: record.name },
              action: "user.logout",
              targetType: "session",
              ipAddress: ipOf(ctx.headers),
            });
          }
        }
      }),
    },

    databaseHooks: {
      session: {
        create: {
          // Backstop: never issue a session to an inactive or tenantless user.
          before: async (session) => {
            const record = await findUserById(db, session.userId);
            if (!record || record.status !== "active" || !record.tenantId) return false;
          },
          after: async (session) => {
            const record = await findUserById(db, session.userId);
            if (!record) return;
            await users(db).updateOne({ _id: record._id }, { $set: { lastLoginAt: new Date() } });
            await writeAudit(db, {
              tenantId: record.tenantId,
              actor: { id: session.userId, name: record.name },
              action: "user.login",
              targetType: "session",
              ipAddress: session.ipAddress ?? undefined,
              userAgent: session.userAgent?.slice(0, 256) ?? undefined,
            });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
