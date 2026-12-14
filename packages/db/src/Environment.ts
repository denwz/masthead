import { fileURLToPath } from "node:url";

import { openDatabase, type OpenDatabase } from "./Database.ts";

/** Local runs of every service keep their data here, inside this package and ignored by git. */
export const localDataDir = fileURLToPath(new URL("../.pglite", import.meta.url));

/**
 * The measurement database when INGEST_DATABASE_URL is set; otherwise a local PGlite database, brought
 * up to date here because no separate migration step runs locally. Postgres is migrated by its own
 * workflow step, so a read such as the report never changes its schema.
 */
export async function openConfiguredDatabase(
  environment: NodeJS.ProcessEnv = process.env,
): Promise<{ database: OpenDatabase; description: string }> {
  const url = environment.INGEST_DATABASE_URL;
  if (url) {
    return { database: await openDatabase({ url }), description: "the database in INGEST_DATABASE_URL" };
  }
  const database = await openDatabase({ dataDir: localDataDir });
  await database.migrate();
  return { database, description: `the local database in ${localDataDir}` };
}
