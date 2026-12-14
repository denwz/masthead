import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { layoutEdition, parseEditionBundle } from "@masthead/core";
import { article, openDatabase, type OpenDatabase, source } from "@masthead/db";

import { buildEditionBundle } from "./BuildBundle.ts";
import { mastheadDaily } from "./Paper.ts";

const hour = 60 * 60 * 1000;
const cutoff = Date.UTC(2026, 11, 14, 6, 30);

function catalogueSource(id: string, publisher: string, papers: string[]): typeof source.$inferInsert {
  return {
    id,
    publisher,
    homepage: `https://${id}.example`,
    feedUrl: `https://${id}.example/feed.xml`,
    papers,
    language: "en",
    licenceMode: "link_only",
    licenceEvidence: `https://${id}.example/terms`,
  };
}

function piece(sourceId: string, slug: string, title: string, firstSeenAt: number): typeof article.$inferInsert {
  return {
    sourceId,
    guid: `https://${sourceId}.example/${slug}`,
    canonicalUrl: `https://${sourceId}.example/${slug}`,
    title,
    standfirst: `${title}, as reported by ${sourceId}, with enough detail to print a standfirst under it.`,
    publishedAt: new Date(firstSeenAt),
    firstSeenAt: new Date(firstSeenAt),
    fetchedAt: new Date(firstSeenAt),
  };
}

describe("buildEditionBundle", () => {
  let database: OpenDatabase;

  beforeEach(async () => {
    database = await openDatabase();
    await database.migrate();
  });

  afterEach(async () => {
    await database.close();
  });

  it("builds a bundle the app can read, with every Section of the Paper", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("harbour", "The Harbour Courier", ["morning-brief"]),
        catalogueSource("gridline", "Gridline", ["technology-ledger"]),
      ]);
    await database.db
      .insert(article)
      .values([
        piece("harbour", "storms", "Coastal towns agree a shared plan to hold back winter storms", cutoff - 2 * hour),
        piece("gridline", "solar", "Solar canopies over car parks come through their first winter", cutoff - 3 * hour),
      ]);

    const bundle = await buildEditionBundle(database.db, mastheadDaily, cutoff);

    assert.deepEqual(parseEditionBundle(JSON.parse(JSON.stringify(bundle))), { ok: true, bundle });
    assert.equal(bundle.date, "2026-12-14");
    assert.deepEqual(
      bundle.paper.sections.map((section) => section.name),
      ["News", "World", "Technology", "Sport", "Culture"],
    );
    assert.deepEqual(bundle.sources, { harbour: "The Harbour Courier", gridline: "Gridline" });
    assert.equal(bundle.edition.storyCount, 2);
    assert.equal(bundle.edition.nextDelivery, Date.UTC(2026, 11, 15, 6, 30));
    const rows = layoutEdition(bundle, { columns: 2, fontScale: 1, singleColumnFontScale: 1.5 });
    assert.equal(rows.at(-1)?.kind, "end");
  });

  it("leaves out paused sources and articles outside the Edition's window", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("harbour", "The Harbour Courier", ["morning-brief"]),
        { ...catalogueSource("paused", "Paused Post", ["morning-brief"]), status: "paused" },
      ]);
    await database.db
      .insert(article)
      .values([
        piece("harbour", "old", "Harbour wall repairs begin before the first storms", cutoff - 30 * hour),
        piece("harbour", "late", "Ferry timetable changes for the holidays are announced", cutoff + hour),
        piece("paused", "news", "Night buses return to the Kellam valley routes", cutoff - hour),
      ]);

    const bundle = await buildEditionBundle(database.db, mastheadDaily, cutoff);

    assert.equal(bundle.edition.storyCount, 0);
    assert.deepEqual(bundle.sources, {});
  });

  it("builds a quiet Edition from an empty catalogue", async () => {
    const bundle = await buildEditionBundle(database.db, mastheadDaily, cutoff);
    assert.equal(bundle.edition.storyCount, 0);
    assert.equal(parseEditionBundle(JSON.parse(JSON.stringify(bundle))).ok, true);
  });
});
