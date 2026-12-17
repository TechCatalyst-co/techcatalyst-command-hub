import { MongoClient, type Db } from "mongodb";
import type { Env } from "./env";

export interface Database {
  client: MongoClient;
  db: Db;
  ping: () => Promise<boolean>;
  close: () => Promise<void>;
}

export async function connectDatabase(
  env: Pick<Env, "MONGODB_URI" | "MONGODB_DB">,
): Promise<Database> {
  const client = new MongoClient(env.MONGODB_URI, {
    appName: "techcatalyst-command-center-api",
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10_000,
    retryWrites: true,
  });
  await client.connect();
  const db = client.db(env.MONGODB_DB);
  return {
    client,
    db,
    ping: async () => {
      try {
        await db.command({ ping: 1 });
        return true;
      } catch {
        return false;
      }
    },
    close: () => client.close(),
  };
}
