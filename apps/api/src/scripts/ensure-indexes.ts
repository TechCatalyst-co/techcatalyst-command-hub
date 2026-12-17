import { loadEnv } from "../env";
import { connectDatabase } from "../db";
import { ensureIndexes } from "../indexes";

const env = loadEnv();
const database = await connectDatabase(env);
try {
  await ensureIndexes(database.db);
  console.log(`Indexes ensured on database "${env.MONGODB_DB}".`);
} finally {
  await database.close();
}
