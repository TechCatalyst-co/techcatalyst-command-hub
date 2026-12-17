import type { Profile, Tenant } from "@techcatalyst/shared";
import type { Db } from "mongodb";
import type { Logger } from "pino";
import type { Auth } from "./auth";
import type { Mailer } from "./mailer";

export interface Services {
  db: Db;
  auth: Auth;
  mailer: Mailer;
  logger: Logger;
  webUrl: string;
}

export type AppEnv = {
  Variables: {
    requestId: string;
    clientIp?: string;
    user: Profile;
    tenant: Tenant;
    sessionId: string;
  };
};
