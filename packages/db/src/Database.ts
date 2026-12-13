import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import * as schema from "./Schema.ts";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export type OpenDatabase = {
  db: Database;
  migrate: () => Promise<void>;
  close: () => Promise<void>;
};

export type DatabaseLocation =
  /** A Postgres connection string, such as the Supabase session pooler. */
  | { url: string }
  /** A PGlite data directory on disk, for local runs. */
  | { dataDir: string }
  /** An in-memory PGlite database, for tests. */
  | Record<string, never>;

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

export async function openDatabase(location: DatabaseLocation = {}): Promise<OpenDatabase> {
  if ("url" in location) {
    const client = postgres(location.url, { max: 4, onnotice: () => undefined });
    const db = drizzlePostgres({ client, schema, casing: "snake_case" });
    return {
      db,
      migrate: () => migratePostgres(db, { migrationsFolder }),
      close: () => client.end(),
    };
  }

  const client = "dataDir" in location ? new PGlite(location.dataDir) : new PGlite();
  await client.waitReady;
  const db = drizzlePglite({ client, schema, casing: "snake_case" });
  return {
    db,
    migrate: () => migratePglite(db, { migrationsFolder }),
    close: () => client.close(),
  };
}
