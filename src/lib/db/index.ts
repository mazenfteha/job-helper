import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getEnv } from "../env";
import * as schema from "./schema";

let pool: Pool | undefined;
let dbInstance: NodePgDatabase<typeof schema> | undefined;

/**
 * Lazily creates and caches the Postgres pool + Drizzle instance.
 * Lazy initialization ensures importing DB modules in unit tests
 * doesn't fail when DATABASE_URL isn't needed.
 */
export function getDb(): NodePgDatabase<typeof schema> {
  if (!dbInstance) {
    const env = getEnv();
    pool = new Pool({ connectionString: env.DATABASE_URL });
    dbInstance = drizzle(pool, { schema });
  }
  return dbInstance;
}
