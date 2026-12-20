import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { type EditionBundle, parseEditionBundle } from "./Bundle.ts";
import { parseShelf, printShelf, type Shelf, shelfFrontPage, shelfVersion } from "./Shelf.ts";
import { findStarterPaper, starterPapers } from "./StarterPapers.ts";

function fixtureBundle(): EditionBundle {
  const parsed = parseEditionBundle(
    JSON.parse(readFileSync(new URL("../fixtures/EditionBundle.json", import.meta.url), { encoding: "utf8" })),
  );
  assert.ok(parsed.ok);
  return parsed.bundle;
}

function quiet(bundle: EditionBundle, date: string): EditionBundle {
  return {
    ...bundle,
    date,
    sources: {},
    edition: { ...bundle.edition, frontPage: [], sections: [], storyCount: 0 },
  };
}

describe("shelfFrontPage", () => {
  it("is the Edition's lead in full and the next two headlines, with the Edition's date", () => {
    const bundle = fixtureBundle();
    const [lead, second, third] = bundle.edition.frontPage;
    assert.ok(lead !== undefined && second !== undefined && third !== undefined);
    assert.deepEqual(shelfFrontPage(bundle), {
      date: "2026-12-14",
      cutoff: bundle.edition.cutoff,
      lead: {
        headline: lead.article.title,
        standfirst: lead.article.standfirst,
        source: bundle.sources[lead.article.sourceId],
        imageUrl: lead.article.imageUrl,
      },
      next: [second.article.title, third.article.title],
    });
  });

  it("leaves out a standfirst the Edition leaves out: cut short by the feed, too short, or the headline again", () => {
    const bundle = fixtureBundle();
    const [lead, ...rest] = bundle.edition.frontPage;
    assert.ok(lead !== undefined);
    const long =
      "Ferries ran late all week as the harbour wall was rebuilt, and the council says the work ends in March.";
    for (const change of [
      { standfirst: long, excerptTruncated: true },
      { standfirst: "Ferries ran late.", excerptTruncated: false },
      { title: long, standfirst: long, excerptTruncated: false },
    ]) {
      const changed = { ...lead, article: { ...lead.article, ...change } };
      const frontPage = shelfFrontPage({ ...bundle, edition: { ...bundle.edition, frontPage: [changed, ...rest] } });
      assert.equal(frontPage?.lead.standfirst, null);
    }
  });

  it("is null for an Edition with no stories", () => {
    assert.equal(shelfFrontPage(quiet(fixtureBundle(), "2026-12-15")), null);
  });
});

describe("printShelf", () => {
  const morningBrief = findStarterPaper("morning-brief");
  const worldDesk = findStarterPaper("world-desk");
  assert.ok(morningBrief !== null && worldDesk !== null);

  it("lists every Paper in shelf order, by name, with its newest front page", () => {
    const bundle = fixtureBundle();
    const shelf = printShelf(starterPapers, new Map([["morning-brief", bundle]]), null);
    assert.equal(shelf.version, shelfVersion);
    assert.deepEqual(
      shelf.entries.map((entry) => [entry.paperId, entry.name]),
      starterPapers.map((paper) => [paper.id, paper.name]),
    );
    assert.deepEqual(shelf.entries[0]?.frontPage, shelfFrontPage(bundle));
    assert.equal(shelf.entries[1]?.frontPage, null);
  });

  it("keeps a quiet Paper's last front page, with its own date", () => {
    const bundle = fixtureBundle();
    const before = printShelf([morningBrief], new Map([["morning-brief", bundle]]), null);
    const after = printShelf(
      [morningBrief, worldDesk],
      new Map([["morning-brief", quiet(bundle, "2026-12-15")]]),
      before,
    );
    assert.deepEqual(after.entries[0]?.frontPage, before.entries[0]?.frontPage);
    assert.equal(after.entries[0]?.frontPage?.date, "2026-12-14");
    assert.equal(after.entries[1]?.frontPage, null);
  });
});

describe("parseShelf", () => {
  const shelf: Shelf = printShelf(starterPapers, new Map([["morning-brief", fixtureBundle()]]), null);

  it("reads back a shelf it printed", () => {
    assert.deepEqual(parseShelf(JSON.parse(JSON.stringify(shelf))), { ok: true, shelf });
  });

  it("reads a shelf printed before front pages carried their cutoff", () => {
    const entry = shelf.entries[0];
    assert.ok(entry?.frontPage);
    const { cutoff: _cutoff, ...older } = entry.frontPage;
    const parsed = parseShelf({ ...shelf, entries: [{ ...entry, frontPage: older }] });
    assert.ok(parsed.ok);
    assert.equal(parsed.shelf.entries[0]?.frontPage?.cutoff, null);
  });

  it("names what makes a shelf unusable", () => {
    const entry = shelf.entries[0];
    assert.ok(entry?.frontPage);
    const withFrontPage = (frontPage: unknown): unknown => ({ ...shelf, entries: [{ ...entry, frontPage }] });
    const cases: [unknown, string][] = [
      [null, "shelf is not an object"],
      [{ ...shelf, version: 2 }, "shelf.version 2 is not 1"],
      [{ ...shelf, entries: {} }, "shelf.entries is not a list"],
      [{ ...shelf, entries: [{ ...entry, name: "" }] }, "shelf.entries[0].name is not text"],
      [
        withFrontPage({ ...entry.frontPage, date: "14 December" }),
        "shelf.entries[0].frontPage.date 14 December is not a date",
      ],
      [withFrontPage({ ...entry.frontPage, cutoff: "dawn" }), "shelf.entries[0].frontPage.cutoff is not a number"],
      [withFrontPage({ ...entry.frontPage, lead: [] }), "shelf.entries[0].frontPage.lead is not an object"],
      [withFrontPage({ ...entry.frontPage, next: [1] }), "shelf.entries[0].frontPage.next[0] is not text"],
    ];
    for (const [json, reason] of cases) {
      assert.deepEqual(parseShelf(json), { ok: false, reason });
    }
  });

  it("lets an error that is not about the shelf through", () => {
    const trap = {
      version: shelfVersion,
      get entries(): never {
        throw new RangeError("not a shelf problem");
      },
    };
    assert.throws(() => parseShelf(trap), RangeError);
  });
});
