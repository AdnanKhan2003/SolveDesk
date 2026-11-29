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
  onnotice: () => {}, // silence routine notice logs
});

export const db = drizzle(client, { schema });
export { schema };
