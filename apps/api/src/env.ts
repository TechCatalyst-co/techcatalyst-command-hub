import { z } from "zod";

const csvUrls = z
  .string()
  .transform((v) =>
    v
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean),
  )
  .pipe(z.array(z.url()).min(1));

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    /** MongoDB Atlas connection string (mongodb+srv://...). Must be a replica set. */
    MONGODB_URI: z.string().startsWith("mongodb"),
    MONGODB_DB: z.string().min(1).default("command_center"),
    /** Browser origins allowed to call the API with credentials, comma-separated. The first is used in email links. */
    WEB_ORIGINS: csvUrls,
    /** Public base URL of this API, e.g. https://api.commandcenter.techcatalyst.co */
    API_URL: z.url().transform((v) => v.replace(/\/$/, "")),
    /** At least 32 random characters: `openssl rand -base64 48`. */
    BETTER_AUTH_SECRET: z.string().min(32),
    RESEND_API_KEY: z.string().startsWith("re_").optional(),
    EMAIL_FROM: z.string().min(3).default("TechCatalyst Command Center <no-reply@techcatalyst.co>"),
    /**
     * Header carrying the real client IP, set by the platform's edge and not
     * forgeable by clients. Used for login rate limits and the audit log.
     */
    CLIENT_IP_HEADER: z.string().min(1).default("cf-connecting-ip"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.RESEND_API_KEY) {
      ctx.addIssue({ code: "custom", path: ["RESEND_API_KEY"], message: "required in production" });
    }
    if (env.NODE_ENV === "production" && !env.API_URL.startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: ["API_URL"], message: "must be https in production" });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parses process.env once at startup and fails fast with a readable error. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${issues.join("\n")}`);
  }
  return parsed.data;
}
