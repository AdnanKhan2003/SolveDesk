import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/solvedesk";

const client = postgres(connectionString, {
  max: process.env.NODE_ENV === "production" ? 10 : 1,
  idle_timeout: 20,
  connect_timeout: 10,
  // Supabase's 6543 pooler hangs on prepared statements and pipelined queries.
  prepare: false,
  max_pipeline: 1,
  onnotice: () => {},
});

export const db = drizzle(client, { schema });
export { schema };
