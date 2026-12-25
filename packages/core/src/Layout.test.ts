import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type EditionBundle, toEditionBundle } from "./Bundle.ts";
import type { Article, EditionItem, Reason } from "./Domain.ts";
import { layoutEdition, type LayoutOptions, type LayoutRow, type PrintedStory, readingOf } from "./Layout.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";

const usable = "A standfirst long enough to print under the headline, at more than eighty characters long.";
const phone: LayoutOptions = { columns: 2, fontScale: 1, singleColumnFontScale: 1.5 };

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

describe("layoutEdition", () => {
  it("prints the Front Page, the index, each Section and the end, in that order", () => {
    assert.deepEqual(kinds(layoutEdition(fullBundle(), phone)), [
      "masthead",
      "lead",
      "storyRow",
      "storyRow",
      "sectionIndex",
      "sectionHead",
      "story",
      "story",
      "sectionHead",
      "quietSection",
      "sectionHead",
      "quietSection",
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

  it("numbers the pages: the Front Page is page 1 and each Section a page after it", () => {
    const rows = layoutEdition(fullBundle(), phone);
    assert.deepEqual(rowsOf(rows, "masthead")[0], {
      kind: "masthead",
      key: "masthead",
      paperName: "The Test Paper",
      date: "2027-03-27",
      timezone: "Europe/London",
      pageCount: 4,
    });
    assert.deepEqual(
      rowsOf(rows, "sectionHead").map(({ name, page, pageCount }) => [name, page, pageCount]),
      [
        ["World", 2, 4],
        ["Technology", 3, 4],
        ["Quiet", 4, 4],
      ],
    );
  });

  it("puts two secondaries to a row on a phone, the last one alone when they are odd", () => {
    const rows = rowsOf(layoutEdition(fullBundle(), phone), "storyRow");
    assert.deepEqual(
      rows.map((row) => row.stories.map((story) => story.key)),
      [
        ["front-2", "front-3"],
        ["front-4", "front-5"],
      ],
    );
    const odd = bundle([item("lead", "world"), item("front-2", "world"), item("front-3", "tech")], {});
    assert.deepEqual(
      rowsOf(layoutEdition(odd, phone), "storyRow").map((row) => row.stories.length),
      [2],
    );
  });

  it("puts one story to a row from the single-column font scale, or in one column", () => {
    for (const options of [
      { ...phone, fontScale: 1.5 },
      { ...phone, columns: 1 as const },
    ]) {
      const rows = rowsOf(layoutEdition(fullBundle(), options), "storyRow");
      assert.deepEqual(
        rows.map((row) => row.stories.length),
        [1, 1, 1, 1],
      );
    }
  });

  it("indexes each Section with its stories and the ones the Front Page took", () => {
    const [index] = rowsOf(layoutEdition(fullBundle(), phone), "sectionIndex");
    assert.deepEqual(index?.sections, [
      { sectionId: "world", name: "World", page: 2, storyCount: 2, onFrontPage: 2 },
      { sectionId: "tech", name: "Technology", page: 3, storyCount: 0, onFrontPage: 2 },
      { sectionId: "quiet", name: "Quiet", page: 4, storyCount: 0, onFrontPage: 0 },
    ]);
  });

  it("says why a Section is quiet", () => {
    const quiet = rowsOf(layoutEdition(fullBundle(), phone), "quietSection");
    assert.deepEqual(
      quiet.map(({ name, why, onFrontPage }) => [name, why, onFrontPage]),
      [
        ["Technology", "on_front_page", 2],
        ["Quiet", "nothing_arrived", 0],
      ],
    );
  });

  it("marks the first story under each Section head", () => {
    const stories = rowsOf(layoutEdition(fullBundle(), phone), "story");
    assert.deepEqual(
      stories.map((row) => [row.story.key, row.first]),
      [
        ["world-1", true],
        ["world-2", false],
      ],
    );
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
      pageCount: 4,
    });
  });

  it("prints a quiet day as the masthead, a quiet line and the end, with no empty slots", () => {
    const rows = layoutEdition(bundle([], {}), phone);
    assert.deepEqual(kinds(rows), ["masthead", "quietEdition", "end"]);
    assert.equal(rowsOf(rows, "masthead")[0]?.pageCount, null);
  });

  it("prints a Section of the Paper that the Edition does not list as quiet", () => {
    const listed = fullBundle();
    listed.edition.sections = listed.edition.sections.filter((section) => section.sectionId !== "quiet");
    const rows = layoutEdition(listed, phone);
    assert.equal(rowsOf(rows, "sectionIndex")[0]?.sections[2]?.storyCount, 0);
    assert.equal(rowsOf(rows, "quietSection")[1]?.why, "nothing_arrived");
  });

  it("leaves out the lead when the Front Page is empty but a Section is not", () => {
    const rows = layoutEdition(bundle([], { tech: [item("tech-1", "tech")] }), phone);
    assert.deepEqual(kinds(rows).slice(0, 3), ["masthead", "sectionIndex", "sectionHead"]);
  });
});

describe("story templates", () => {
  it("makes a story with an image and a usable standfirst a picture story", () => {
    assert.deepEqual(storyOf({ imageUrl: "https://images.example/1.jpg", standfirst: usable }), {
      key: "only",
      template: "picture",
      headline: "Headline only",
      standfirst: usable,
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
