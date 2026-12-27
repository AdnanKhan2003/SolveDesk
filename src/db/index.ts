import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/solvedesk";

const globalForDb = globalThis as unknown as { pgClient?: postgres.Sql };

// reused across dev hot reloads so each reload doesn't open a new pool
const client =
  globalForDb.pgClient ??
  postgres(connectionString, {
    max: process.env.NODE_ENV === "production" ? 10 : 5,
    idle_timeout: 120,
    connect_timeout: 10,
    // Supabase's 6543 pooler hangs on prepared statements and pipelined queries.
    prepare: false,
    max_pipeline: 1,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
export { schema };
