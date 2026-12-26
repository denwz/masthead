import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { findStarterPaper, type FullText, layoutEdition, parseEditionBundle, type StarterPaper } from "@slowpaper/core";
import { article, openDatabase, type OpenDatabase, source } from "@slowpaper/db";

import { buildEditionBundle, buildStoryPool } from "./BuildBundle.ts";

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
        catalogueSource("futurity", "Gridline", ["technology-ledger"]),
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
        piece("futurity", "solar", "Solar canopies over car parks come through their first winter", cutoff - 3 * hour),
      ]);

    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);

    assert.deepEqual(parseEditionBundle(JSON.parse(JSON.stringify(bundle))), { ok: true, bundle, unknownReasons: [] });
    assert.equal(bundle.date, "2026-12-14");
    assert.deepEqual(
      bundle.paper.sections.map((section) => section.name),
      ["News", "World", "AI", "Science and technology", "Sport", "Culture"],
    );
    assert.deepEqual(bundle.sources, { "govuk-news": "The Harbour Courier", futurity: "Gridline" });
    assert.equal(bundle.edition.storyCount, 2);
    assert.equal(bundle.edition.nextDelivery, Date.UTC(2026, 11, 15, 6, 30));
    const rows = layoutEdition(bundle, { columns: 2, columnWidth: 171, fontScale: 1, singleColumnFontScale: 1.5 });
    assert.equal(rows.at(-1)?.kind, "end");
  });

  it("carries the Paper's rules as printed: each Section's budget and sources, every active source named", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("govuk-news", "The Harbour Courier", ["morning-brief"]),
        catalogueSource("futurity", "Gridline", ["morning-brief"]),
        { ...catalogueSource("conversation-uk", "Paused Post", ["morning-brief"]), status: "paused" },
      ]);

    const { rules } = (await buildEditionBundle(database.db, morningBrief, cutoff)).paper;

    assert.deepEqual(
      rules?.sections.map(({ sectionId, budget, sourceIds }) => [sectionId, budget, sourceIds]),
      [
        ["news", 8, ["govuk-news"]],
        ["world", 6, []],
        ["ai", 5, []],
        ["technology", 6, ["futurity"]],
        ["sport", 5, []],
        ["culture", 4, []],
      ],
    );
    assert.deepEqual(rules?.sources, [
      { sourceId: "govuk-news", name: "The Harbour Courier", trust: "normal" },
      { sourceId: "futurity", name: "Gridline", trust: "normal" },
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
        piece("govuk-news", "old", "Harbour wall repairs begin before the first storms", cutoff - 73 * hour),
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
        catalogueSource("nasa", "Gridline", ["technology-ledger"]),
        catalogueSource("loc-blog", "The Archive", ["culture-review"]),
      ]);
    await database.db
      .insert(article)
      .values([
        piece("nasa", "solar", "Solar canopies over car parks come through their first winter", cutoff - hour),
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

  it("reads the stories of the last 72 hours that can fill a place, for the Edition and the pool (spec 015)", async () => {
    await database.db.insert(source).values([catalogueSource("eff", "Liberty Lines", ["technology-ledger"])]);
    const seen = cutoff - 71 * hour;
    const rights = piece("eff", "rights", "Digital rights group wins a ruling on repair", seen);
    await database.db.insert(article).values([rights]);

    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);
    const pool = await buildStoryPool(database.db, cutoff, "UTC");

    assert.ok(bundle.edition.frontPage[0]?.reasons.some((reason) => reason.kind === "filled"));
    assert.deepEqual(
      pool.stories.map((story) => story.articles.map((entry) => entry.title)),
      [["Digital rights group wins a ruling on repair"]],
    );
  });

  it("leaves an archive's unreadable record out of the Edition and the pool, and judges no other source", async () => {
    await database.db
      .insert(source)
      .values([
        catalogueSource("nara-todays-document", "The Archive", ["morning-brief"]),
        catalogueSource("govuk-news", "The Harbour Courier", ["morning-brief"]),
      ]);
    const fullText = (words: string): FullText => ({
      blocks: [{ kind: "paragraph", runs: [{ text: words }] }],
      picturesLeftOut: false,
      licence: { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
    });
    const codes = fullText("3-1816-31 Harbour 250ac31 the A388300 127 HB-300");
    await database.db.insert(article).values([
      { ...piece("nara-todays-document", "back", "300 - Walls - 1931", cutoff - hour), fullText: codes },
      {
        ...piece("nara-todays-document", "caption", "Three men on the harbour wall", cutoff - 2 * hour),
        fullText: fullText("Three men stand on the wall at low tide."),
      },
      piece("nara-todays-document", "letter", "Letter from Ida Pell to the pilots", cutoff - 3 * hour),
      { ...piece("govuk-news", "table", "Ferry times for the winter months", cutoff - 4 * hour), fullText: codes },
    ]);
    const readable = [
      "Ferry times for the winter months",
      "Letter from Ida Pell to the pilots",
      "Three men on the harbour wall",
    ];

    const { edition } = await buildEditionBundle(database.db, morningBrief, cutoff);
    const printed = [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
    assert.deepEqual(printed.map((item) => item.article.title).sort(), readable);

    const pool = await buildStoryPool(database.db, cutoff, "UTC");
    assert.deepEqual(pool.stories.flatMap((story) => story.articles.map((entry) => entry.title)).sort(), readable);
  });

  it("builds a quiet Edition from an empty catalogue", async () => {
    const bundle = await buildEditionBundle(database.db, morningBrief, cutoff);
    assert.equal(bundle.edition.storyCount, 0);
    assert.equal(parseEditionBundle(JSON.parse(JSON.stringify(bundle))).ok, true);
  });
});
