import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type EditionBundle, toEditionBundle } from "./Bundle.ts";
import type { Article, EditionItem, Reason } from "./Domain.ts";
import { layoutEdition, type LayoutOptions, type LayoutRow, type PrintedStory, readingOf } from "./Layout.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";

const usable = "A standfirst long enough to print under the headline, at more than eighty characters long.";
const phone: LayoutOptions = { columns: 2, columnWidth: 171, fontScale: 1, singleColumnFontScale: 1.5 };

function inSection(sectionId: string, sourceId: string): Reason {
  return { kind: "section", sectionId, via: "source", sourceId };
}

function item(id: string, sectionId: string | null, overrides: Partial<Article> = {}): EditionItem {
  const sourceId = overrides.sourceId ?? `${sectionId ?? "loose"}-source`;
  return {
    storyKey: id,
    article: article({ id, sourceId, ...overrides }),
    score: 1,
    reasons: sectionId === null ? [] : [inSection(sectionId, sourceId)],
  };
}

function bundle(frontPage: EditionItem[], sections: Record<string, EditionItem[]>): EditionBundle {
  const items = [...frontPage, ...Object.values(sections).flat()];
  const sourceIds = [
    ...items.map(({ article }) => article.sourceId),
    ...paper().sources.map((entry) => entry.sourceId),
  ];
  const names = Object.fromEntries(sourceIds.map((sourceId) => [sourceId, `Name of ${sourceId}`]));
  return toEditionBundle(
    paper(),
    {
      paperId: "paper-1",
      windowStart: start - 24 * hour,
      cutoff: start,
      frontPage,
      sections: ["world", "tech", "quiet"].map((sectionId) => ({ sectionId, items: sections[sectionId] ?? [] })),
      storyCount: items.length,
      nextDelivery: start + 24 * hour,
    },
    names,
  );
}

/** A full Edition: a lead and four secondaries, World with stories, Technology on the front page only. */
function fullBundle(): EditionBundle {
  return bundle(
    [
      item("lead", "world", { imageUrl: "https://images.example/lead.jpg", standfirst: usable }),
      item("front-2", "world"),
      item("front-3", "tech"),
      item("front-4", "tech"),
      item("front-5", null),
    ],
    { world: [item("world-1", "world"), item("world-2", "world", { sourceId: "other-world" })] },
  );
}

function kinds(rows: LayoutRow[]): string[] {
  return rows.map((row) => row.kind);
}

function rowsOf<K extends LayoutRow["kind"]>(rows: LayoutRow[], kind: K): Extract<LayoutRow, { kind: K }>[] {
  return rows.filter((row): row is Extract<LayoutRow, { kind: K }> => row.kind === kind);
}

function storyOf(overrides: Partial<Article>): PrintedStory {
  const rows = layoutEdition(bundle([item("only", "world", overrides)], {}), phone);
  return (rowsOf(rows, "lead")[0] as Extract<LayoutRow, { kind: "lead" }>).story;
}

const picture = { imageUrl: "https://images.example/1.jpg" };

/** So many stories in one Section, best first. */
function ranked(count: number, sectionId = "world"): EditionItem[] {
  return Array.from({ length: count }, (_, index) => item(`${sectionId}-${index + 1}`, sectionId));
}

/** The Front Page's rows under its lead, as the keys of the stories side by side. */
function pairsOf(secondaries: EditionItem[], options = phone): string[][] {
  const rows = layoutEdition(bundle([item("lead", "world"), ...secondaries], {}), options);
  return rowsOf(rows, "storyRow").map((row) => row.stories.map((story) => story.key));
}

describe("layoutEdition", () => {
  it("prints the Front Page, the index, each Section with stories, what got nothing and the end, in that order", () => {
    assert.deepEqual(kinds(layoutEdition(fullBundle(), phone)), [
      "masthead",
      "lead",
      "storyRow",
      "storyRow",
      "sectionIndex",
      "sectionHead",
      "sectionLead",
      "story",
      "nothingToday",
      "end",
    ]);
  });

  it("gives the same rows for the same bundle and options", () => {
    assert.deepEqual(layoutEdition(fullBundle(), phone), layoutEdition(fullBundle(), phone));
  });

  it("keys every row uniquely", () => {
    const keys = layoutEdition(fullBundle(), phone).map((row) => row.key);
    assert.equal(new Set(keys).size, keys.length);
  });

  it("prints every story once, in rank order, whatever the options", () => {
    const full = bundle(
      [item("lead", "tech"), item("front-2", "tech", picture), item("front-3", "world"), item("front-4", "world")],
      { world: ranked(9), tech: ranked(6, "tech") },
    );
    const printed = [...full.edition.frontPage, ...full.edition.sections.flatMap((section) => section.items)];
    for (const options of [phone, { ...phone, columns: 1 as const }, { ...phone, fontScale: 3 }]) {
      const keys = layoutEdition(full, options).flatMap((row) => {
        switch (row.kind) {
          case "lead":
          case "sectionLead":
          case "story":
            return [row.story.key];
          case "storyRow":
            return row.stories.map((story) => story.key);
          case "briefs":
            return row.columns.flat().map((story) => story.key);
          default:
            return [];
        }
      });
      assert.deepEqual(
        keys,
        printed.map((entry) => entry.storyKey),
      );
    }
  });

  it("numbers the pages: the Front Page is page 1 and each Section with stories a page after it", () => {
    const rows = layoutEdition(bundle([item("lead", "world")], { world: ranked(1), quiet: ranked(1, "quiet") }), phone);
    assert.deepEqual(rowsOf(rows, "masthead")[0], {
      kind: "masthead",
      key: "masthead",
      paperName: "The Test Paper",
      date: "2027-03-27",
      timezone: "Europe/London",
      pageCount: 3,
    });
    assert.deepEqual(
      rowsOf(rows, "sectionHead").map(({ name, page, pageCount }) => [name, page, pageCount]),
      [
        ["World", 2, 3],
        ["Quiet", 3, 3],
      ],
    );
    assert.equal(rowsOf(rows, "end")[0]?.pageCount, 3);
  });

  it("has no index and no page number when the Front Page holds every story", () => {
    const rows = layoutEdition(bundle([item("lead", "world"), item("front-2", "tech")], {}), phone);
    assert.deepEqual(kinds(rows), ["masthead", "lead", "storyRow", "nothingToday", "end"]);
    assert.equal(rowsOf(rows, "masthead")[0]?.pageCount, null);
    assert.equal(rowsOf(rows, "end")[0]?.pageCount, 1);
  });

  it("indexes only the Sections with a page", () => {
    const [index] = rowsOf(layoutEdition(fullBundle(), phone), "sectionIndex");
    assert.deepEqual(index?.sections, [{ sectionId: "world", name: "World", page: 2, storyCount: 2 }]);
  });

  it("names once the Sections that got nothing, and not those with a story on the Front Page", () => {
    assert.deepEqual(rowsOf(layoutEdition(fullBundle(), phone), "nothingToday"), [
      { kind: "nothingToday", key: "nothing", sections: ["Quiet"] },
    ]);
    const thin = layoutEdition(bundle([item("lead", "world")], {}), phone);
    assert.deepEqual(rowsOf(thin, "nothingToday")[0]?.sections, ["Technology", "Quiet"]);
  });

  it("counts a Section of the Paper that the Edition does not list as one that got nothing", () => {
    const listed = fullBundle();
    listed.edition.sections = listed.edition.sections.filter((section) => section.sectionId !== "quiet");
    assert.deepEqual(rowsOf(layoutEdition(listed, phone), "nothingToday")[0]?.sections, ["Quiet"]);
  });

  it("names no Section when each has a story", () => {
    const rows = layoutEdition(
      bundle([item("lead", "world")], { tech: ranked(1, "tech"), quiet: ranked(1, "quiet") }),
      phone,
    );
    assert.deepEqual(rowsOf(rows, "nothingToday"), []);
  });

  it("ends with the date, the next delivery and what the Edition held", () => {
    const [end] = rowsOf(layoutEdition(fullBundle(), phone), "end");
    assert.deepEqual(end, {
      kind: "end",
      key: "end",
      paperName: "The Test Paper",
      date: "2027-03-27",
      timezone: "Europe/London",
      nextDelivery: start + 24 * hour,
      storyCount: 7,
      sourceCount: 4,
      pageCount: 2,
    });
  });

  it("prints a quiet day as the masthead, a quiet line and the end, with no empty slots", () => {
    const rows = layoutEdition(bundle([], {}), phone);
    assert.deepEqual(kinds(rows), ["masthead", "quietEdition", "end"]);
    assert.equal(rowsOf(rows, "masthead")[0]?.pageCount, null);
  });

  it("leaves out the lead when the Front Page is empty but a Section is not", () => {
    const rows = layoutEdition(bundle([], { tech: [item("tech-1", "tech")] }), phone);
    assert.deepEqual(kinds(rows).slice(0, 3), ["masthead", "sectionIndex", "sectionHead"]);
  });
});

describe("the Front Page", () => {
  it("names the Section of each story, where it has one", () => {
    const rows = layoutEdition(fullBundle(), phone);
    const stories = [
      ...rowsOf(rows, "lead").map((row) => row.story),
      ...rowsOf(rows, "storyRow").flatMap((row) => row.stories),
    ];
    assert.deepEqual(
      stories.map((story) => story.section),
      ["World", "World", "Technology", "Technology", null],
    );
  });

  it("puts two secondaries side by side on a phone, the last one alone when they are odd", () => {
    assert.deepEqual(pairsOf(ranked(4)), [
      ["world-1", "world-2"],
      ["world-3", "world-4"],
    ]);
    assert.deepEqual(pairsOf(ranked(3)), [["world-1", "world-2"], ["world-3"]]);
  });

  it("puts one story to a row from the single-column font scale, or in one column", () => {
    assert.deepEqual(pairsOf(ranked(2), { ...phone, fontScale: 1.5 }), [["world-1"], ["world-2"]]);
    assert.deepEqual(pairsOf(ranked(2), { ...phone, columns: 1 }), [["world-1"], ["world-2"]]);
  });

  const long = `${usable} ${usable} ${usable}`;

  /** The lines of summary of two stories side by side, or null when each gets a row of its own. */
  function summaryLines(left: Partial<Article>, right: Partial<Article>, options = phone): (number | null)[] | null {
    const rows = layoutEdition(
      bundle([item("lead", "world"), item("left", "world", left), item("right", "world", right)], {}),
      options,
    );
    const stories = (rowsOf(rows, "storyRow")[0] as Extract<LayoutRow, { kind: "storyRow" }>).stories;
    return stories.length === 1 ? null : stories.map((story) => (story.standfirst === null ? 0 : story.summaryLines));
  }

  it("never puts a headline alone beside a picture, which would leave a hole", () => {
    const bare = item("bare", "world");
    const pictured = item("pictured", "world", picture);
    const text = item("text", "world", { standfirst: long });
    assert.deepEqual(pairsOf([bare, pictured]), [["bare"], ["pictured"]]);
    assert.deepEqual(pairsOf([pictured, bare]), [["pictured"], ["bare"]]);
    assert.deepEqual(pairsOf([pictured, text]), [["pictured", "text"]]);
    assert.deepEqual(pairsOf([bare, pictured, text]), [["bare"], ["pictured", "text"]]);
  });

  it("fills the room beside a picture with more of the summary, and prints none under that picture", () => {
    assert.deepEqual(summaryLines({ ...picture, standfirst: long }, { standfirst: long }), [0, 6]);
    assert.deepEqual(summaryLines({ standfirst: long }, { ...picture, standfirst: long }), [6, 0]);
  });

  it("puts two stories in rows of their own when one would end three lines or more before the other", () => {
    const words = (lines: number): string => Array.from({ length: lines }, () => "seventeen letters").join(" ");
    assert.deepEqual(summaryLines({ title: words(4) }, { title: words(2) }), [0, 0]);
    assert.equal(summaryLines({ title: words(5) }, { title: words(2) }), null);
  });

  it("prints three lines under two pictures, and none when one of them has no summary", () => {
    const both = { ...picture, standfirst: long };
    assert.deepEqual(summaryLines(both, both), [3, 3]);
    assert.deepEqual(summaryLines(both, picture), [0, 0]);
  });

  it("gives the story with the longer headline fewer lines, so both end together, and never a single line", () => {
    const title = "Eleven councils along the estuary agree one plan to hold back the winter storms";
    assert.deepEqual(summaryLines({ title, standfirst: long }, { standfirst: long }), [0, 6]);
    const shorter = { title: title.slice(0, 49), standfirst: long };
    assert.deepEqual(summaryLines(shorter, { standfirst: long }), [4, 6]);
  });

  it("measures with the column's width and the reader's text size", () => {
    const pair = [{ ...picture }, { standfirst: long }] as const;
    assert.deepEqual(summaryLines(...pair, { ...phone, columnWidth: 286 }), [0, 8]);
    assert.deepEqual(summaryLines(...pair, { ...phone, fontScale: 1.4 }), [0, 4]);
  });

  it("prints the whole summary of the lead and of a story in a row of its own", () => {
    const rows = layoutEdition(
      bundle([item("lead", "world", { standfirst: usable }), item("alone", "world", { standfirst: usable })], {}),
      phone,
    );
    assert.deepEqual(
      [rowsOf(rows, "lead")[0]?.story, rowsOf(rows, "storyRow")[0]?.stories[0]].map((story) => [
        story?.standfirst,
        story?.summaryLines,
      ]),
      [
        [usable, null],
        [usable, null],
      ],
    );
  });
});

describe("a Section", () => {
  function sectionRows(count: number, options = phone): LayoutRow[] {
    return layoutEdition(bundle([], { world: ranked(count) }), options);
  }

  it("opens with its first story, with or without a picture", () => {
    const rows = layoutEdition(
      bundle([], { world: [item("first", "world"), item("second", "world", picture)] }),
      phone,
    );
    assert.equal(rowsOf(rows, "sectionLead")[0]?.story.key, "first");
    assert.deepEqual(
      rowsOf(rows, "story").map((row) => row.story.key),
      ["second"],
    );
  });

  it("ends in brief from six stories on, with four headlines at most", () => {
    const counts = [1, 5, 6, 7, 8, 12].map((count) => {
      const rows = sectionRows(count);
      const briefs = rowsOf(rows, "briefs").flatMap((row) => row.columns.flat());
      return [count, rowsOf(rows, "story").length, briefs.length];
    });
    assert.deepEqual(counts, [
      [1, 0, 0],
      [5, 4, 0],
      [6, 3, 2],
      [7, 3, 3],
      [8, 3, 4],
      [12, 7, 4],
    ]);
  });

  it("sets the briefs in two columns, each read from its top, or in one at large text", () => {
    const columns = (options: LayoutOptions): string[][] | undefined =>
      rowsOf(sectionRows(7, options), "briefs")[0]?.columns.map((stories) => stories.map((story) => story.key));
    assert.deepEqual(columns(phone), [["world-5", "world-6"], ["world-7"]]);
    assert.deepEqual(columns({ ...phone, fontScale: 1.5 }), [["world-5", "world-6", "world-7"]]);
  });

  it("keeps the summaries of its later stories short, and prints them whole at large text", () => {
    const stories = [item("first", "world", { standfirst: usable }), item("second", "world", { standfirst: usable })];
    const lines = (options: LayoutOptions): (number | null | undefined)[] => {
      const rows = layoutEdition(bundle([], { world: stories }), options);
      return [rowsOf(rows, "sectionLead")[0]?.story.summaryLines, rowsOf(rows, "story")[0]?.story.summaryLines];
    };
    assert.deepEqual(lines(phone), [null, 3]);
    assert.deepEqual(lines({ ...phone, fontScale: 1.5 }), [null, null]);
  });

  it("puts a later story's picture beside its text, or above it at large text", () => {
    const beside = (options: LayoutOptions): boolean | undefined => rowsOf(sectionRows(2, options), "story")[0]?.beside;
    assert.equal(beside(phone), true);
    assert.equal(beside({ ...phone, fontScale: 1.5 }), false);
  });

  it("leaves the Section's name off its own stories", () => {
    assert.equal(rowsOf(sectionRows(1), "sectionLead")[0]?.story.section, null);
  });
});

describe("story templates", () => {
  it("makes a story with an image and a usable standfirst a picture story", () => {
    assert.deepEqual(storyOf({ imageUrl: "https://images.example/1.jpg", standfirst: usable }), {
      key: "only",
      template: "picture",
      headline: "Headline only",
      standfirst: usable,
      summaryLines: null,
      section: "World",
      source: "Name of world-source",
      imageUrl: "https://images.example/1.jpg",
      url: "https://news.example/only",
      reading: { language: null, fromRight: false },
    });
  });

  it("makes a story with an image and no usable standfirst a picture story without one", () => {
    const story = storyOf({ imageUrl: "https://images.example/1.jpg", standfirst: "Too short." });
    assert.equal(story.template, "picture");
    assert.equal(story.standfirst, null);
  });

  it("makes a story with only a usable standfirst a text story", () => {
    const story = storyOf({ standfirst: usable });
    assert.equal(story.template, "text");
    assert.equal(story.standfirst, usable);
  });

  it("makes a story with neither a brief", () => {
    const story = storyOf({ standfirst: usable, excerptTruncated: true });
    assert.equal(story.template, "brief");
    assert.equal(story.standfirst, null);
  });
});

describe("readingOf", () => {
  it("knows the language of a source the reader added, and the direction from the headline", () => {
    const printed = fullBundle();
    const { rules } = printed.paper;
    assert.ok(rules);
    const added = { sourceId: "feed:https://harbour.example/rss", name: "Al Mina", trust: "normal" as const };
    const withFeed = {
      ...printed,
      paper: {
        ...printed.paper,
        rules: { ...rules, sources: [{ ...added, feed: { language: "ar", missing: null } }] },
      },
    };
    const story = { sourceId: added.sourceId, title: "الميناء يفتح من جديد" };
    assert.deepEqual(readingOf(withFeed, story), { language: "ar", fromRight: true });
    const older = { ...printed, paper: { ...printed.paper, rules: null } };
    assert.deepEqual(readingOf(older, story), { language: null, fromRight: true });
  });
});
