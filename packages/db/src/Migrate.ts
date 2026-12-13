import { openDatabase } from "./Database.ts";

const url = process.env.INGEST_DATABASE_URL;
if (!url) {
  console.error("INGEST_DATABASE_URL is not set, so there is no Postgres database to migrate.");
  process.exit(1);
}

const database = await openDatabase({ url });
try {
  await database.migrate();
  console.log("Migrations applied.");
} finally {
  await database.close();
}
