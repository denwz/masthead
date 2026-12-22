import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { sql } from "drizzle-orm";

import { openDatabase, type OpenDatabase } from "./Database.ts";
import { article, edition, fetchLog, source, type FetchOutcome, type LicenceMode } from "./Schema.ts";

const exampleSource: typeof source.$inferInsert = {
  id: "example-news",
  publisher: "Example News",
  homepage: "https://news.example.com",
  feedUrl: "https://news.example.com/feed.xml",
  papers: ["morning-brief"],
  language: "en",
  licenceMode: "link_only",
  licenceEvidence: "https://news.example.com/terms",
};

const exampleArticle: typeof article.$inferInsert = {
  sourceId: exampleSource.id,
  guid: "https://news.example.com/2026/12/13/harbour",
  canonicalUrl: "https://news.example.com/2026/12/13/harbour",
  title: "Harbour reopens after storm repairs",
  publishedAt: new Date("2026-12-13T07:00:00Z"),
  fetchedAt: new Date("2026-12-13T07:05:00Z"),
};

/** The rows of a raw query on PGlite, which the shared Database type leaves unknown. */
function rowsOf(result: unknown): unknown[] {
  if (typeof result === "object" && result !== null && "rows" in result && Array.isArray(result.rows)) {
    return result.rows;
  }
  throw new Error("The query result has no rows");
}

describe("database", () => {
  let database: OpenDatabase;

  beforeEach(async () => {
    database = await openDatabase();
    await database.migrate();
  });

  afterEach(async () => {
    await database.close();
  });

  it("applies every migration to an empty database", async () => {
    assert.deepEqual(await database.db.select().from(source), []);
    assert.deepEqual(await database.db.select().from(article), []);
    assert.deepEqual(await database.db.select().from(fetchLog), []);
    assert.deepEqual(await database.db.select().from(edition), []);
  });

  it("turns on row level security for every table, so Supabase's public Data API reads and writes nothing", async () => {
    const result = await database.db.execute(
      sql`select relname, relrowsecurity from pg_class
          where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname`,
    );
    assert.deepEqual(rowsOf(result), [
      { relname: "article", relrowsecurity: true },
      { relname: "edition", relrowsecurity: true },
      { relname: "fetch_log", relrowsecurity: true },
      { relname: "source", relrowsecurity: true },
    ]);
  });

  it("starts a new source as active with no failures", async () => {
    const [created] = await database.db.insert(source).values(exampleSource).returning();
    assert.equal(created?.status, "active");
    assert.equal(created?.consecutiveFailures, 0);
  });

  it("rejects a second source with the same feed URL", async () => {
    await database.db.insert(source).values(exampleSource);
    await assert.rejects(database.db.insert(source).values({ ...exampleSource, id: "example-news-copy" }));
  });

  it("rejects a licence mode the spec does not define", async () => {
    await assert.rejects(
      database.db.insert(source).values({ ...exampleSource, licenceMode: "scraped" as LicenceMode }),
    );
  });

  it("rejects the same guid twice for one source", async () => {
    await database.db.insert(source).values(exampleSource);
    await database.db.insert(article).values(exampleArticle);
    await assert.rejects(
      database.db.insert(article).values({ ...exampleArticle, canonicalUrl: "https://news.example.com/other" }),
    );
  });

  it("rejects the same canonical URL twice for one source", async () => {
    await database.db.insert(source).values(exampleSource);
    await database.db.insert(article).values(exampleArticle);
    await assert.rejects(database.db.insert(article).values({ ...exampleArticle, guid: "another-guid" }));
  });

  it("rejects a fetch outcome the ingest service does not record", async () => {
    await database.db.insert(source).values(exampleSource);
    await assert.rejects(
      database.db.insert(fetchLog).values({
        sourceId: exampleSource.id,
        startedAt: new Date(),
        durationMs: 120,
        outcome: "maybe" as FetchOutcome,
      }),
    );
  });

  const exampleEdition: typeof edition.$inferInsert = {
    paperId: "masthead-daily",
    date: "2027-01-10",
    cutoff: new Date("2027-01-10T05:30:00Z"),
    builtAt: new Date("2027-01-10T05:30:02Z"),
    publishedAt: new Date("2027-01-10T05:30:03Z"),
    path: "papers/masthead-daily/editions/2027-01-10.json",
  };

  it("keeps the rows from before hourly Editions, which have no hour, and one Edition per Paper and hour", async () => {
    await database.db.insert(edition).values(exampleEdition);
    await database.db.insert(edition).values({ ...exampleEdition, path: "elsewhere.json" });
    const hourly = {
      ...exampleEdition,
      hour: "2027-01-10T14",
      path: "papers/masthead-daily/hours/2027-01-10T14Z.json",
    };
    await database.db.insert(edition).values(hourly);
    await assert.rejects(database.db.insert(edition).values(hourly));
    await database.db.insert(edition).values({ ...hourly, paperId: "pool" });
  });

  it("rejects an Edition date that is not YYYY-MM-DD, or an hour that is not YYYY-MM-DDTHH", async () => {
    await assert.rejects(database.db.insert(edition).values({ ...exampleEdition, date: "10 January 2027" }));
    await assert.rejects(database.db.insert(edition).values({ ...exampleEdition, hour: "2027-01-10T24" }));
    await assert.rejects(database.db.insert(edition).values({ ...exampleEdition, hour: "2027-01-10" }));
  });
});
