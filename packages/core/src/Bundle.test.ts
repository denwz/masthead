import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { editionDate, findEditionItem, parseEditionBundle, toEditionBundle } from "./Bundle.ts";
import { noWholeStories } from "./DeclinedSites.ts";
import { withdrawnFacts } from "./DidYouKnow.ts";
import type { Edition, EditionItem, Reason } from "./Domain.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";

const everyReason: Reason[] = [
  { kind: "section", sectionId: "world", via: "source", sourceId: "trusted-world" },
  { kind: "section", sectionId: "world", via: "keyword", keyword: "harbour" },
  { kind: "trust", sourceId: "trusted-world", tier: "trusted" },
  { kind: "coverage", sources: 2 },
  { kind: "recency", newestPublishedAt: start },
  { kind: "source_cap", sourceId: "normal-world" },
  { kind: "filled" },
  { kind: "event", alsoIn: ["normal-world"] },
  { kind: "event", alsoIn: ["normal-world"], leads: true },
  { kind: "front_page", rank: 1 },
];

function item(id: string, sourceId: string, reasons: Reason[] = []): EditionItem {
  return { storyKey: id, article: article({ id, sourceId }), score: 1.5, reasons };
}

function edition(): Edition {
  return {
    paperId: "paper-1",
    windowStart: start - 24 * hour,
    cutoff: start,
    frontPage: [
      {
        ...item("a1", "trusted-world", everyReason),
        article: article({
          id: "a1",
          sourceId: "trusted-world",
          standfirst: "A standfirst.",
          byline: "Ida Pell",
          imageUrl: "https://images.example/a1.jpg",
          imageWidth: 1200,
          excerptTruncated: true,
        }),
      },
    ],
    sections: [
      { sectionId: "world", items: [item("a2", "normal-world")] },
      { sectionId: "tech", items: [item("a3", "occasional-tech")] },
      { sectionId: "quiet", items: [] },
    ],
    storyCount: 3,
    nextDelivery: start + 24 * hour,
  };
}

const names = {
  "trusted-world": "The Harbour Courier",
  "normal-world": "Northgate Review",
  "occasional-tech": "Gridline",
  unassigned: "Valley Post",
};

function validJson(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(toEditionBundle(paper(), edition(), names))) as Record<string, unknown>;
}

/** A valid bundle with one value replaced, or removed when the value is undefined. */
function withValue(path: (string | number)[], value: unknown): unknown {
  const json = validJson();
  let parent: Record<string | number, unknown> = json;
  for (const step of path.slice(0, -1)) {
    parent = parent[step] as Record<string | number, unknown>;
  }
  const last = path.at(-1) as string | number;
  if (value === undefined) {
    delete parent[last];
  } else {
    parent[last] = value;
  }
  return json;
}

function reasonOf(json: unknown): string {
  const result = parseEditionBundle(json);
  assert.equal(result.ok, false);
  return result.ok ? "" : result.reason;
}

describe("toEditionBundle", () => {
  it("carries the Paper's name, timezone and Sections, and the Edition's date", () => {
    const bundle = toEditionBundle(paper(), edition(), names);
    assert.equal(bundle.version, 1);
    assert.equal(bundle.date, "2027-03-27");
    assert.deepEqual(bundle.paper, {
      id: "paper-1",
      name: "The Test Paper",
      timezone: "Europe/London",
      sections: [
        { id: "world", name: "World" },
        { id: "tech", name: "Technology" },
        { id: "quiet", name: "Quiet" },
      ],
      rules: {
        sections: [
          { sectionId: "world", budget: 6, sourceIds: ["trusted-world", "normal-world"] },
          { sectionId: "tech", budget: 3, sourceIds: ["occasional-tech"] },
          { sectionId: "quiet", budget: 2, sourceIds: [] },
        ],
        sources: [
          { sourceId: "trusted-world", name: "The Harbour Courier", trust: "trusted" },
          { sourceId: "normal-world", name: "Northgate Review", trust: "normal" },
          { sourceId: "occasional-tech", name: "Gridline", trust: "occasional" },
          { sourceId: "unassigned", name: "Valley Post", trust: "normal" },
        ],
      },
    });
  });

  it("names every source of the Paper in its rules, printed or not", () => {
    const { rules } = toEditionBundle(paper(), edition(), names).paper;
    assert.deepEqual(
      rules?.sources.map((source) => source.name),
      ["The Harbour Courier", "Northgate Review", "Gridline", "Valley Post"],
    );
  });

  it("refuses a Paper source that has no name, even one with no story printed", () => {
    const { unassigned: _left, ...printedOnly } = names;
    assert.throws(() => toEditionBundle(paper(), edition(), printedOnly), {
      message: "No display name for source unassigned.",
    });
  });

  it("keeps only the names of sources the Edition prints", () => {
    assert.deepEqual(toEditionBundle(paper(), edition(), names).sources, {
      "trusted-world": "The Harbour Courier",
      "normal-world": "Northgate Review",
      "occasional-tech": "Gridline",
    });
  });

  it("refuses an Edition with a source that has no name", () => {
    assert.throws(() => toEditionBundle(paper(), edition(), { "trusted-world": "The Harbour Courier" }), {
      message: "No display name for source normal-world.",
    });
  });
});

describe("editionDate", () => {
  it("is the cutoff's date in the Paper's timezone", () => {
    assert.equal(editionDate(Date.UTC(2026, 11, 14, 6, 30), "Europe/London"), "2026-12-14");
    assert.equal(editionDate(Date.UTC(2026, 11, 13, 17, 30), "Pacific/Auckland"), "2026-12-14");
  });
});

describe("parseEditionBundle", () => {
  it("gives back a deep-equal bundle after a trip through JSON", () => {
    const bundle = toEditionBundle(paper(), edition(), names);
    const result = parseEditionBundle(JSON.parse(JSON.stringify(bundle)));
    assert.deepEqual(result, { ok: true, bundle, unknownReasons: [] });
  });

  it("keeps whether the reader ticked a source on a list of ours or typed it in (spec 022)", () => {
    const own = paper();
    const feed = { url: "https://liman.example/rss", name: "Liman", language: "tr" };
    const [first, second, ...rest] = own.sources;
    assert.ok(first && second);
    const sources = [
      { ...first, feed: { ...feed, suggested: true as const, publisher: "Liman" } },
      { ...second, feed },
    ];
    const bundle = toEditionBundle({ ...own, sources: [...sources, ...rest] }, edition(), names);
    const result = parseEditionBundle(JSON.parse(JSON.stringify(bundle)));
    assert.deepEqual(result.ok && result.bundle.paper.rules?.sources.slice(0, 2).map((source) => source.feed), [
      { language: "tr", missing: null, suggested: true },
      { language: "tr", missing: null },
    ]);
  });

  it("reads a bundle from before the Paper's rules travelled with it, without them", () => {
    const result = parseEditionBundle(withValue(["paper", "rules"], undefined));
    assert.equal(result.ok, true);
    assert.equal(result.ok && result.bundle.paper.rules, null);
  });

  it("reads where the full texts are, and none in a bundle from before they were published (spec 014)", () => {
    const textsPath = "papers/full-texts/2026-12-14T06Z-morning-brief.json";
    for (const [given, read] of [
      [textsPath, textsPath],
      [undefined, null],
    ] as const) {
      const result = parseEditionBundle(withValue(["textsPath"], given));
      assert.equal(result.ok && result.bundle.textsPath, read);
    }
    assert.equal(reasonOf(withValue(["textsPath"], 3)), "bundle.textsPath is not text");
  });

  it("reads which publishers' stories open on their own site, and the app's own list before it did (spec 024)", () => {
    for (const [given, read] of [
      [["gazette.example"], ["gazette.example"]],
      [undefined, noWholeStories],
    ] as const) {
      const result = parseEditionBundle(withValue(["noWholeStories"], given));
      assert.deepEqual(result.ok && result.bundle.noWholeStories, read);
    }
    assert.equal(reasonOf(withValue(["noWholeStories"], [3])), "bundle.noWholeStories[0] is not text");
  });

  it("reads which facts turned out to be wrong, and the app's own list in a file from before it had one (spec 023)", () => {
    for (const [given, read] of [
      [["a-wrong-fact"], ["a-wrong-fact"]],
      [undefined, withdrawnFacts],
    ] as const) {
      const result = parseEditionBundle(withValue(["withdrawnFacts"], given));
      assert.deepEqual(result.ok && result.bundle.withdrawnFacts, read);
    }
    assert.equal(reasonOf(withValue(["withdrawnFacts"], "all")), "bundle.withdrawnFacts is not a list");
  });

  it("leaves out a reason of a kind it does not know, and names that kind once", () => {
    const json = validJson();
    const edition = json.edition as {
      frontPage: { reasons: unknown[] }[];
      sections: { items: { reasons: unknown[] }[] }[];
    };
    edition.frontPage[0]?.reasons.push({ kind: "followed", storyId: "s1" });
    edition.sections[0]?.items[0]?.reasons.push({ kind: "followed" }, { kind: "letters", count: 2 });
    const result = parseEditionBundle(json);
    assert.ok(result.ok);
    assert.deepEqual(result.unknownReasons, ["followed", "letters"]);
    assert.deepEqual(
      result.bundle.edition.frontPage[0]?.reasons.map((reason) => reason.kind),
      everyReason.map((reason) => reason.kind),
    );
    assert.deepEqual(result.bundle.edition.sections[0]?.items[0]?.reasons, []);
  });

  it("drops fields it does not know", () => {
    const result = parseEditionBundle(withValue(["edition", "readerClicks"], 12));
    assert.equal(result.ok, true);
    assert.equal(result.ok && "readerClicks" in result.bundle.edition, false);
  });

  it("refuses anything that is not a bundle", () => {
    assert.equal(reasonOf(null), "bundle is not an object");
    assert.equal(reasonOf([]), "bundle is not an object");
    assert.equal(reasonOf("edition"), "bundle is not an object");
  });

  it("refuses a version it does not know", () => {
    assert.equal(reasonOf(withValue(["version"], 2)), "bundle.version 2 is not a version this app reads");
  });

  const refusals: [string, (string | number)[], unknown, string][] = [
    ["a missing date", ["date"], undefined, "bundle.date is not a date"],
    ["a date in another format", ["date"], "14/12/2026", "bundle.date is not a date"],
    ["a day of printing in another format", ["printedOn"], "noon", "bundle.printedOn is not a date"],
    ["a time of printing in words", ["printedAt"], "noon", "bundle.printedAt is not a number"],
    ["a missing Paper", ["paper"], undefined, "bundle.paper is not an object"],
    ["an empty Paper name", ["paper", "name"], "", "bundle.paper.name is not text"],
    ["Sections that are not a list", ["paper", "sections"], {}, "bundle.paper.sections is not a list"],
    ["a Section without a name", ["paper", "sections", 0, "name"], 7, "bundle.paper.sections[0].name is not text"],
    ["sources that are not an object", ["sources"], ["Gridline"], "bundle.sources is not an object"],
    ["a source name that is not text", ["sources", "normal-world"], 3, "bundle.sources.normal-world is not text"],
    ["a missing Edition", ["edition"], undefined, "bundle.edition is not an object"],
    ["a cutoff that is not a number", ["edition", "cutoff"], "06:30", "bundle.edition.cutoff is not a number"],
    ["a cutoff of null", ["edition", "cutoff"], null, "bundle.edition.cutoff is not a number"],
    ["a front page that is not a list", ["edition", "frontPage"], null, "bundle.edition.frontPage is not a list"],
    ["an item that is not an object", ["edition", "frontPage", 0], 1, "bundle.edition.frontPage[0] is not an object"],
    [
      "an article without a title",
      ["edition", "frontPage", 0, "article", "title"],
      undefined,
      "bundle.edition.frontPage[0].article.title is not text",
    ],
    [
      "a standfirst that is neither text nor null",
      ["edition", "frontPage", 0, "article", "standfirst"],
      false,
      "bundle.edition.frontPage[0].article.standfirst is not text",
    ],
    [
      "an image width that is neither a number nor null",
      ["edition", "frontPage", 0, "article", "imageWidth"],
      "wide",
      "bundle.edition.frontPage[0].article.imageWidth is not a number",
    ],
    [
      "a truncation flag that is not true or false",
      ["edition", "frontPage", 0, "article", "excerptTruncated"],
      "yes",
      "bundle.edition.frontPage[0].article.excerptTruncated is not true or false",
    ],
    [
      "reasons that are not a list",
      ["edition", "frontPage", 0, "reasons"],
      {},
      "bundle.edition.frontPage[0].reasons is not a list",
    ],
    [
      "a reason without a kind",
      ["edition", "frontPage", 0, "reasons", 0, "kind"],
      undefined,
      "bundle.edition.frontPage[0].reasons[0].kind is not text",
    ],
    [
      "a reason that is not an object",
      ["edition", "frontPage", 0, "reasons", 0],
      "popular",
      "bundle.edition.frontPage[0].reasons[0] is not an object",
    ],
    [
      "a section reason matched some other way",
      ["edition", "frontPage", 0, "reasons", 0, "via"],
      "clicks",
      "bundle.edition.frontPage[0].reasons[0].via clicks is not a way a Section matches",
    ],
    [
      "a trust tier it does not know",
      ["edition", "frontPage", 0, "reasons", 2, "tier"],
      "sponsored",
      "bundle.edition.frontPage[0].reasons[2].tier sponsored is not a trust tier",
    ],
    [
      "a coverage reason without a count",
      ["edition", "frontPage", 0, "reasons", 3, "sources"],
      undefined,
      "bundle.edition.frontPage[0].reasons[3].sources is not a number",
    ],
    ["Edition sections that are not a list", ["edition", "sections"], 1, "bundle.edition.sections is not a list"],
    [
      "a Section's items that are not a list",
      ["edition", "sections", 0, "items"],
      undefined,
      "bundle.edition.sections[0].items is not a list",
    ],
    [
      "an Edition for another Paper",
      ["edition", "paperId"],
      "paper-2",
      "bundle.edition.paperId paper-2 is not the Paper paper-1",
    ],
    [
      "a story in a Section the Paper does not have",
      ["edition", "sections", 1, "sectionId"],
      "sport",
      "bundle.edition.sections[1].sectionId sport is not a Section of the Paper",
    ],
    [
      "a story whose source has no name",
      ["sources", "normal-world"],
      undefined,
      "bundle.edition.sections[0].items[0].article.sourceId normal-world has no name in bundle.sources",
    ],
    ["rules that are not an object", ["paper", "rules"], [], "bundle.paper.rules is not an object"],
    [
      "rule Sections that are not a list",
      ["paper", "rules", "sections"],
      null,
      "bundle.paper.rules.sections is not a list",
    ],
    [
      "rules for fewer Sections than the Paper has",
      ["paper", "rules", "sections"],
      [{ sectionId: "world", budget: 6, sourceIds: [] }],
      "bundle.paper.rules.sections has 1 Sections, not the Paper's 3",
    ],
    [
      "rules for Sections in another order",
      ["paper", "rules", "sections", 1, "sectionId"],
      "quiet",
      "bundle.paper.rules.sections[1].sectionId quiet is not the Paper's Section tech",
    ],
    [
      "a budget that is not a number",
      ["paper", "rules", "sections", 0, "budget"],
      "six",
      "bundle.paper.rules.sections[0].budget is not a number",
    ],
    [
      "a Section's source ids that are not a list",
      ["paper", "rules", "sections", 0, "sourceIds"],
      "trusted-world",
      "bundle.paper.rules.sections[0].sourceIds is not a list",
    ],
    [
      "a Section's source id that is not text",
      ["paper", "rules", "sections", 0, "sourceIds", 0],
      4,
      "bundle.paper.rules.sections[0].sourceIds[0] is not text",
    ],
    [
      "a Section's source the rules do not name",
      ["paper", "rules", "sections", 1, "sourceIds", 0],
      "gridline-2",
      "bundle.paper.rules.sections[1].sourceIds[0] gridline-2 has no entry in bundle.paper.rules.sources",
    ],
    ["rule sources that are not a list", ["paper", "rules", "sources"], {}, "bundle.paper.rules.sources is not a list"],
    [
      "a rule source without a name",
      ["paper", "rules", "sources", 3, "name"],
      "",
      "bundle.paper.rules.sources[3].name is not text",
    ],
    [
      "a rule source with a trust tier it does not know",
      ["paper", "rules", "sources", 0, "trust"],
      "sponsored",
      "bundle.paper.rules.sources[0].trust sponsored is not a trust tier",
    ],
    [
      "a reason a feed is missing that it does not know",
      ["paper", "rules", "sources", 0, "feed"],
      { language: null, missing: "asleep" },
      "bundle.paper.rules.sources[0].feed.missing asleep is not a reason a feed is missing",
    ],
    [
      "a story count that does not match the stories",
      ["edition", "storyCount"],
      4,
      "bundle.edition.storyCount 4 is not the 3 stories in the Edition",
    ],
  ];

  for (const [what, path, value, reason] of refusals) {
    it(`refuses ${what}`, () => {
      assert.equal(reasonOf(withValue(path, value)), reason);
    });
  }

  it("lets an error that is not about the bundle through", () => {
    const broken = {
      get version(): number {
        throw new RangeError("a getter failed");
      },
    };
    assert.throws(() => parseEditionBundle(broken), RangeError);
  });

  it("does not throw on a bundle it cannot read", () => {
    const parsed: unknown[] = [undefined, 0, true, { version: 1 }];
    for (const value of parsed) {
      assert.doesNotThrow(() => parseEditionBundle(value));
    }
  });
});

describe("findEditionItem", () => {
  const bundle = toEditionBundle(paper(), edition(), names);

  it("finds a story on the Front Page", () => {
    assert.equal(findEditionItem(bundle, "a1")?.article.byline, "Ida Pell");
  });

  it("finds a story in a Section", () => {
    assert.equal(findEditionItem(bundle, "a3")?.article.sourceId, "occasional-tech");
  });

  it("is null for a story the Edition does not hold", () => {
    assert.equal(findEditionItem(bundle, "elsewhere"), null);
  });
});
