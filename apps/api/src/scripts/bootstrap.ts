/**
 * Usage (after `npm run build -w @techcatalyst/api`):
 *   npm run bootstrap -w @techcatalyst/api -- --email you@techcatalyst.co --name "Your Name"
 * Optional: --tenant-name "TechCatalyst" --tenant-slug techcatalyst
 */
import { parseArgs } from "node:util";
import pino from "pino";
import { createAuth } from "../auth";
import { connectDatabase } from "../db";
import { loadEnv } from "../env";
import { ensureIndexes } from "../indexes";
import { memoryMailer, resendMailer } from "../mailer";
import { provisionTenant } from "../provision";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    "tenant-name": { type: "string", default: "TechCatalyst" },
    "tenant-slug": { type: "string", default: "techcatalyst" },
  },
});
if (!values.email || !values.name) {
  console.error('Usage: bootstrap --email you@example.com --name "Your Name"');
  process.exit(1);
}

const env = loadEnv();
const logger = pino({ level: "info" });
const database = await connectDatabase(env);
try {
  await ensureIndexes(database.db);
  const outbox = memoryMailer();
  const mailer = env.RESEND_API_KEY
    ? resendMailer(env.RESEND_API_KEY, env.EMAIL_FROM, logger)
    : outbox;
  const auth = createAuth({ env, db: database.db, client: database.client, mailer, logger });
  const webUrl = env.WEB_ORIGINS[0]!;
  const result = await provisionTenant(
    { db: database.db, auth, mailer, webUrl },
    {
      adminEmail: values.email,
      adminName: values.name,
      tenantName: values["tenant-name"]!,
      tenantSlug: values["tenant-slug"]!,
    },
  );
  console.log(`Tenant ${result.tenantId} ready. Invite sent to ${values.email}.`);
  if (!env.RESEND_API_KEY) {
    // No email provider configured (local dev): show the link once.
    console.log(
      `\nSet-password link (expires in 72h):\n${outbox.outbox[0]?.text.match(/https?:\S+/)?.[0]}\n`,
    );
  }
} finally {
  await database.close();
}
