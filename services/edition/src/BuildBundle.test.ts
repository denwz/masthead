import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { findStarterPaper, layoutEdition, parseEditionBundle, type StarterPaper } from "@slowpaper/core";
import { article, openDatabase, type OpenDatabase, source } from "@slowpaper/db";

import { buildEditionBundle } from "./BuildBundle.ts";

const hour = 60 * 60 * 1000;
const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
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
        catalogueSource("govuk-news", "The Harbour Courier", ["morning-brief"]),
        catalogueSource("nasa", "Gridline", ["technology-ledger"]),
      ]);
    await database.db
      .insert(article)
      .values([
        piece(
          "govuk-news",
          "storms",
          "Coastal towns agree a shared plan to hold back winter storms",
          cutoff - 2 * hour,
        ),
        piece("nasa", "solar", "Solar canopies over car parks come through their first winter", cutoff - 3 * hour),
      ]);

    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);

    assert.deepEqual(parseEditionBundle(JSON.parse(JSON.stringify(bundle))), { ok: true, bundle, unknownReasons: [] });
    assert.equal(bundle.date, "2026-12-14");
    assert.deepEqual(
      bundle.paper.sections.map((section) => section.name),
      ["News", "World", "Technology", "Sport", "Culture"],
    );
    assert.deepEqual(bundle.sources, { "govuk-news": "The Harbour Courier", nasa: "Gridline" });
    assert.equal(bundle.edition.storyCount, 2);
    assert.equal(bundle.edition.nextDelivery, Date.UTC(2026, 11, 15, 6, 30));
    const rows = layoutEdition(bundle, { columns: 2, fontScale: 1, singleColumnFontScale: 1.5 });
    assert.equal(rows.at(-1)?.kind, "end");
  });

  it("carries the Paper's rules as printed: each Section's budget and sources, every active source named", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("govuk-news", "The Harbour Courier", ["morning-brief"]),
        catalogueSource("nasa", "Gridline", ["morning-brief"]),
        { ...catalogueSource("conversation-uk", "Paused Post", ["morning-brief"]), status: "paused" },
      ]);

    const { rules } = (await buildEditionBundle(database.db, morningBrief, cutoff)).paper;

    assert.deepEqual(
      rules?.sections.map(({ sectionId, budget, sourceIds }) => [sectionId, budget, sourceIds]),
      [
        ["news", 6, ["govuk-news"]],
        ["world", 6, []],
        ["technology", 5, ["nasa"]],
        ["sport", 5, []],
        ["culture", 4, []],
      ],
    );
    assert.deepEqual(rules?.sources, [
      { sourceId: "govuk-news", name: "The Harbour Courier", trust: "normal" },
      { sourceId: "nasa", name: "Gridline", trust: "normal" },
    ]);
  });

  it("leaves out paused sources and articles outside the Edition's window", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("govuk-news", "The Harbour Courier", ["morning-brief"]),
        { ...catalogueSource("conversation-uk", "Paused Post", ["morning-brief"]), status: "paused" },
      ]);
    await database.db
      .insert(article)
      .values([
        piece("govuk-news", "old", "Harbour wall repairs begin before the first storms", cutoff - 30 * hour),
        piece("govuk-news", "late", "Ferry timetable changes for the holidays are announced", cutoff + hour),
        piece("conversation-uk", "news", "Night buses return to the Kellam valley routes", cutoff - hour),
      ]);

    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);

    assert.equal(bundle.edition.storyCount, 0);
    assert.deepEqual(bundle.sources, {});
  });

  it("prints only the sources the Paper's definition names, each in its own Section", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("eff", "Liberty Lines", ["technology-ledger"]),
        catalogueSource("loc-blog", "The Archive", ["culture-review"]),
      ]);
    await database.db
      .insert(article)
      .values([
        piece("eff", "rights", "Digital rights group wins a ruling on repair", cutoff - hour),
        piece("loc-blog", "maps", "A collection of harbour maps goes online", cutoff - 2 * hour),
      ]);

    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);

    assert.deepEqual(bundle.sources, { "loc-blog": "The Archive" });
    assert.equal(bundle.edition.storyCount, 1);
    assert.deepEqual(
      bundle.edition.frontPage[0]?.reasons.find((reason) => reason.kind === "section"),
      { kind: "section", sectionId: "culture", via: "source", sourceId: "loc-blog" },
    );
  });

  it("builds a quiet Edition from an empty catalogue", async () => {
    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);
    assert.equal(bundle.edition.storyCount, 0);
    assert.equal(parseEditionBundle(JSON.parse(JSON.stringify(bundle))).ok, true);
  });
});
