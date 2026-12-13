import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { openDatabase, type OpenDatabase } from "./Database.ts";
import { article, fetchLog, source, type FetchOutcome, type LicenceMode } from "./Schema.ts";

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
});
