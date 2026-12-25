import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://anytoons:anytoons_dev@localhost:5432/anytoons";

const globalForDb = globalThis as unknown as {
  postgresClient?: ReturnType<typeof postgres>;
};

export const sqlClient =
  globalForDb.postgresClient ??
  postgres(connectionString, {
    max: 15,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.postgresClient = sqlClient;
}

export const db = drizzle(sqlClient, { schema });
export type Database = typeof db;
