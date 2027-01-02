import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Paper, ReaderFeed } from "./Domain.ts";
import {
  editPaper,
  maxSectionBudget,
  ownPaperFrom,
  ownPaperId,
  ownPaperVersion,
  parseOwnPaper,
  starterPapersPrinting,
} from "./OwnPaper.ts";
import { feedSourceId, mostReaderFeeds } from "./ReaderFeeds.ts";
import { findStarterPaper, type StarterPaper, starterSources } from "./StarterPapers.ts";
import { paper } from "./testing/Builders.ts";

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;

describe("ownPaperFrom", () => {
  it("copies the Starter Paper's Sections, budgets, sources and trust, under the reader's own id", () => {
    const own = ownPaperFrom(morningBrief);
    assert.equal(own.id, ownPaperId);
    assert.equal(own.name, "The Morning Brief, yours");
    assert.deepEqual(
      own.sections,
      morningBrief.sections.map(({ id, name, budget }) => ({ id, name, budget })),
    );
    assert.deepEqual(own.sources, starterSources(morningBrief));
    assert.deepEqual(own.rules, []);
    assert.equal(own.deliveryTime, morningBrief.deliveryTime);
    assert.equal(own.timezone, morningBrief.timezone);
  });
});

describe("starterPapersPrinting", () => {
  it("names the Starter Papers that print a source, in shelf order", () => {
    assert.deepEqual(starterPapersPrinting("futurity"), ["The Morning Brief", "The Technology Ledger"]);
    assert.deepEqual(starterPapersPrinting("no-such-source"), []);
  });
});

describe("editPaper", () => {
  const base = paper({ id: ownPaperId });

  it("renames the Paper, trimmed, and refuses a blank name", () => {
    assert.equal(editPaper(base, { kind: "renamePaper", name: "  My Paper " }).name, "My Paper");
    assert.throws(() => editPaper(base, { kind: "renamePaper", name: "   " }), /A name cannot be blank/);
  });

  it("adds a Section at the end with an id of its own and a budget of 5", () => {
    const added = editPaper(base, { kind: "addSection", name: "Space & Science" });
    assert.deepEqual(added.sections.at(-1), { id: "space-science", name: "Space & Science", budget: 5 });
    const again = editPaper(added, { kind: "addSection", name: "Space science" });
    assert.equal(again.sections.at(-1)?.id, "space-science-2");
    const symbols = editPaper(base, { kind: "addSection", name: "★" });
    assert.equal(symbols.sections.at(-1)?.id, "section");
  });

  it("renames a Section and keeps its id", () => {
    const renamed = editPaper(base, { kind: "renameSection", sectionId: "tech", name: "Gadgets" });
    assert.deepEqual(renamed.sections[1], { id: "tech", name: "Gadgets", budget: 3 });
  });

  it("removes a Section with its sources and the words it looked for", () => {
    const withWord = editPaper(base, { kind: "addSectionWord", sectionId: "world", word: "harbour" });
    const removed = editPaper(withWord, { kind: "removeSection", sectionId: "world" });
    assert.deepEqual(
      removed.sections.map((section) => section.id),
      ["tech", "quiet"],
    );
    assert.deepEqual(
      removed.sources.map((source) => source.sourceId),
      ["occasional-tech", "unassigned"],
    );
    assert.deepEqual(removed.rules, []);
  });

  it("moves a Section up or down, and leaves it where it is at either end", () => {
    const ids = (moved: Paper): string[] => moved.sections.map((section) => section.id);
    assert.deepEqual(ids(editPaper(base, { kind: "moveSection", sectionId: "tech", by: -1 })), [
      "tech",
      "world",
      "quiet",
    ]);
    assert.deepEqual(ids(editPaper(base, { kind: "moveSection", sectionId: "tech", by: 1 })), [
      "world",
      "quiet",
      "tech",
    ]);
    assert.deepEqual(ids(editPaper(base, { kind: "moveSection", sectionId: "world", by: -1 })), [
      "world",
      "tech",
      "quiet",
    ]);
    assert.deepEqual(ids(editPaper(base, { kind: "moveSection", sectionId: "quiet", by: 1 })), [
      "world",
      "tech",
      "quiet",
    ]);
  });

  it("sets a budget from 1 to the most a Section holds, and refuses anything else", () => {
    assert.equal(editPaper(base, { kind: "setBudget", sectionId: "tech", budget: 1 }).sections[1]?.budget, 1);
    assert.equal(
      editPaper(base, { kind: "setBudget", sectionId: "tech", budget: maxSectionBudget }).sections[1]?.budget,
      maxSectionBudget,
    );
    assert.throws(() => editPaper(base, { kind: "setBudget", sectionId: "tech", budget: 0 }), /from 1 to 10/);
    assert.throws(() => editPaper(base, { kind: "setBudget", sectionId: "tech", budget: 11 }), /from 1 to 10/);
    assert.throws(() => editPaper(base, { kind: "setBudget", sectionId: "tech", budget: 2.5 }), /from 1 to 10/);
  });

  it("adds a source to a Section as normal, and refuses one already in the Paper", () => {
    const added = editPaper(base, { kind: "addSource", sectionId: "quiet", sourceId: "futurity" });
    assert.deepEqual(added.sources.at(-1), { sourceId: "futurity", trust: "normal", sectionId: "quiet" });
    assert.throws(
      () => editPaper(base, { kind: "addSource", sectionId: "quiet", sourceId: "normal-world" }),
      /normal-world is already in the paper/,
    );
  });

  it("adds a feed the reader found, once, and at most 20 of them", () => {
    const feed = { url: "https://feeds.nos.example/nieuws", name: " NOS ", language: "nl" };
    const added = editPaper(base, { kind: "addFeed", sectionId: "quiet", feed });
    assert.deepEqual(added.sources.at(-1), {
      sourceId: feedSourceId(feed.url),
      trust: "normal",
      sectionId: "quiet",
      feed: { ...feed, name: "NOS" },
    });
    assert.throws(() => editPaper(added, { kind: "addFeed", sectionId: "tech", feed }), /already in the paper/);
    assert.throws(() => editPaper(base, { kind: "addFeed", sectionId: "none", feed }), /No Section none/);
    const addAnother = (from: Paper, number: number): Paper =>
      editPaper(from, { kind: "addFeed", sectionId: "quiet", feed: { ...feed, url: `${feed.url}/${number}` } });
    const full = Array.from({ length: mostReaderFeeds }, (_, number) => number).reduce(addAnother, base);
    assert.throws(() => addAnother(full, mostReaderFeeds), /at most 20/);
  });

  it("adds the sites a reader ticked for a country to a Section of its own, and more of them to the same one", () => {
    const site = (name: string): ReaderFeed => ({
      url: `https://${name}.example/rss`,
      name,
      language: "tr",
      suggested: true,
      publisher: name,
    });
    const added = editPaper(base, { kind: "addSites", section: "Turkey", feeds: [site("one"), site("two")] });
    const section = added.sections.at(-1);
    assert.deepEqual([added.sections.length, section?.name], [base.sections.length + 1, "Turkey"]);
    const again = editPaper(added, { kind: "addSites", section: "Turkey", feeds: [site("three")] });
    assert.deepEqual(again.sections, added.sections);
    assert.deepEqual(
      again.sources.filter((source) => source.sectionId === section?.id).map((source) => source.feed),
      [site("one"), site("two"), site("three")],
    );
    assert.throws(
      () => editPaper(added, { kind: "addSites", section: "Turkey", feeds: [site("one")] }),
      /already in the paper/,
    );
  });

  it("corrects the language of a feed, and of nothing else", () => {
    const feed = { url: "https://err.example/rss", name: "ERR", language: "en" };
    const sourceId = feedSourceId(feed.url);
    const added = editPaper(base, { kind: "addFeed", sectionId: "quiet", feed });
    const corrected = editPaper(added, { kind: "setLanguage", sourceId, language: "et" });
    assert.deepEqual(corrected.sources.at(-1)?.feed, { ...feed, language: "et" });
    assert.deepEqual(corrected.sources.slice(0, -1), base.sources);
    assert.throws(
      () => editPaper(base, { kind: "setLanguage", sourceId: "normal-world", language: "nl" }),
      /not a source the reader added/,
    );
  });

  it("takes a source out of the Paper, and with it a rule that left it out", () => {
    const muted = editPaper(base, { kind: "leaveOutSource", sourceId: "normal-world" });
    const removed = editPaper(muted, { kind: "removeSource", sourceId: "normal-world" });
    assert.equal(
      removed.sources.some((source) => source.sourceId === "normal-world"),
      false,
    );
    assert.deepEqual(removed.rules, []);
  });

  it("sets a source's trust", () => {
    const trusted = editPaper(base, { kind: "setTrust", sourceId: "normal-world", trust: "trusted" });
    assert.deepEqual(trusted.sources[1], { sourceId: "normal-world", trust: "trusted", sectionId: "world" });
  });

  it("adds and removes a word a Section looks for, once whatever its case", () => {
    const added = editPaper(base, { kind: "addSectionWord", sectionId: "tech", word: " Solar " });
    assert.deepEqual(added.rules, [{ kind: "section_keyword", sectionId: "tech", keyword: "Solar" }]);
    assert.throws(() => editPaper(added, { kind: "addSectionWord", sectionId: "tech", word: "solar" }), /already/);
    assert.deepEqual(editPaper(added, { kind: "addSectionWord", sectionId: "world", word: "solar" }).rules.length, 2);
    const removed = editPaper(added, { kind: "removeSectionWord", sectionId: "tech", word: "Solar" });
    assert.deepEqual(removed.rules, []);
  });

  it("leaves out a word or a source once, and brings either back", () => {
    const word = editPaper(base, { kind: "leaveOutWord", word: "transfer rumours" });
    assert.deepEqual(word.rules, [{ kind: "exclude_keyword", keyword: "transfer rumours" }]);
    assert.throws(() => editPaper(word, { kind: "leaveOutWord", word: "Transfer Rumours" }), /already/);
    const source = editPaper(word, { kind: "leaveOutSource", sourceId: "normal-world" });
    assert.deepEqual(source.rules.at(-1), { kind: "mute_source", sourceId: "normal-world" });
    assert.throws(() => editPaper(source, { kind: "leaveOutSource", sourceId: "normal-world" }), /already/);
    const back = editPaper(source, {
      kind: "bringBack",
      rule: { kind: "exclude_keyword", keyword: "transfer rumours" },
    });
    assert.deepEqual(back.rules, [{ kind: "mute_source", sourceId: "normal-world" }]);
  });

  it("refuses an edit to a Section or source the Paper does not have, and a blank word", () => {
    assert.throws(() => editPaper(base, { kind: "renameSection", sectionId: "none", name: "X" }), /No Section none/);
    assert.throws(() => editPaper(base, { kind: "setTrust", sourceId: "none", trust: "trusted" }), /No source none/);
    assert.throws(() => editPaper(base, { kind: "removeSource", sourceId: "none" }), /No source none/);
    assert.throws(() => editPaper(base, { kind: "leaveOutSource", sourceId: "none" }), /No source none/);
    assert.throws(() => editPaper(base, { kind: "leaveOutWord", word: " " }), /A word cannot be blank/);
  });

  it("never changes the Paper it was given", () => {
    const before = structuredClone(base);
    editPaper(base, { kind: "setTrust", sourceId: "normal-world", trust: "trusted" });
    editPaper(base, { kind: "addSection", name: "More" });
    assert.deepEqual(base, before);
  });
});

describe("parseOwnPaper", () => {
  const stored = { version: ownPaperVersion, from: "morning-brief", paper: ownPaperFrom(morningBrief) };
  const withPaper = (change: (paper: Record<string, unknown>) => void): unknown => {
    const copy = structuredClone(stored) as unknown as { paper: Record<string, unknown> };
    change(copy.paper);
    return copy;
  };

  it("reads the stored Paper back as it was written", () => {
    const edited = editPaper(
      editPaper(stored.paper, { kind: "addSectionWord", sectionId: "technology", word: "solar" }),
      { kind: "leaveOutSource", sourceId: "futurity" },
    );
    const written = JSON.parse(JSON.stringify({ ...stored, paper: edited })) as unknown;
    assert.deepEqual(parseOwnPaper(written), { ok: true, own: { from: "morning-brief", paper: edited } });
  });

  it("remembers which feeds we suggested, and who publishes them", () => {
    const feed = {
      url: "https://daily.example/rss",
      name: "Daily",
      language: "en",
      suggested: true as const,
      publisher: "D",
    };
    const own = editPaper(stored.paper, { kind: "addFeed", sectionId: "technology", feed });
    const parsed = parseOwnPaper(JSON.parse(JSON.stringify({ ...stored, version: 1, paper: own })));
    assert.deepEqual(parsed.ok ? parsed.own.paper.sources.at(-1)?.feed : parsed.reason, feed);
  });

  it("reads the feeds the reader added back, and refuses one without an address", () => {
    const feed = { url: "https://letter.example/rss/ai", name: "Letter", language: null };
    const added = editPaper(stored.paper, { kind: "addFeed", sectionId: "technology", feed });
    const written = JSON.parse(JSON.stringify({ ...stored, paper: added })) as { paper: Paper };
    assert.deepEqual(parseOwnPaper(written), { ok: true, own: { from: "morning-brief", paper: added } });
    (written.paper.sources.at(-1) as { feed: unknown }).feed = { name: "Letter", language: null };
    const parsed = parseOwnPaper(written);
    assert.match(parsed.ok ? "" : parsed.reason, /feed\.url is not text/);
  });

  it("refuses a file of another version, or one that is not the reader's Paper", () => {
    assert.deepEqual(parseOwnPaper({ ...stored, version: 2 }), {
      ok: false,
      reason: "ownPaper.version is not 1",
    });
    assert.deepEqual(parseOwnPaper(withPaper((paper) => (paper.id = "morning-brief"))), {
      ok: false,
      reason: "ownPaper.paper.id is not yours",
    });
    assert.equal(parseOwnPaper("nonsense").ok, false);
  });

  it("refuses Sections, sources and rules that do not fit together", () => {
    type Stored = {
      sections: { id: string; name: string; budget: number }[];
      sources: Record<string, unknown>[];
      rules: unknown[];
    };
    const cases: [(paper: Stored) => void, RegExp][] = [
      [(paper) => (paper.sections[1] = { id: "news", name: "Again", budget: 3 }), /twice/],
      [(paper) => ((paper.sections[0] as { budget: number }).budget = 0), /budget is not from 1 to 10/],
      [(paper) => ((paper.sources[0] as Record<string, unknown>).sectionId = "none"), /no Section none/],
      [(paper) => ((paper.sources[0] as Record<string, unknown>).trust = "famous"), /trust is not a trust tier/],
      [(paper) => paper.sources.push({ ...paper.sources[0] }), /in the paper twice/],
      [(paper) => (paper.rules = [{ kind: "section_keyword", sectionId: "none", keyword: "x" }]), /no Section none/],
      [(paper) => (paper.rules = [{ kind: "popular" }]), /kind is not a rule/],
    ];
    for (const [change, reason] of cases) {
      const parsed = parseOwnPaper(withPaper((paper) => change(paper as unknown as Stored)));
      assert.equal(parsed.ok, false);
      assert.match(parsed.ok ? "" : parsed.reason, reason);
    }
  });

  it("reads a source that feeds no Section, and every kind of rule", () => {
    const loose = withPaper((paper) => {
      (paper.sources as unknown[]).push({ sourceId: "loose", trust: "occasional", sectionId: null });
      paper.rules = [
        { kind: "exclude_keyword", keyword: "x" },
        { kind: "mute_source", sourceId: "loose" },
        { kind: "section_keyword", sectionId: "news", keyword: "y" },
      ];
    });
    const parsed = parseOwnPaper(loose);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.ok && parsed.own.paper.rules.length, 3);
  });
});
