import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/solvedesk";

// For serverless or dev environments, handle pooling appropriately
const client = postgres(connectionString, {
  max: process.env.NODE_ENV === "production" ? 10 : 1,
  idle_timeout: 20,
  connect_timeout: 10,
  // Supabase's transaction pooler (Supavisor, port 6543) breaks two postgres.js defaults:
  // - prepared statements are not supported
  // - pipelining several in-flight queries on one connection hangs after the first
  //   query and leaks its open transaction (and row locks) to other pooled clients.
  // Verified against this project's DB: 10 concurrent upserts hang with max_pipeline
  // at its default (100) and succeed with 1.
  prepare: false,
  max_pipeline: 1,
  onnotice: () => {}, // silence routine notice logs
});

export const db = drizzle(client, { schema });
export { schema };
