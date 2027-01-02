import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type EditionBundle, toEditionBundle } from "./Bundle.ts";
import type { Article, EditionItem, Reason } from "./Domain.ts";
import {
  layoutEdition,
  type LayoutOptions,
  type LayoutRow,
  type PrintedStory,
  readingOf,
  storiesIn,
} from "./Layout.ts";
import { nothingParked, park, printParked } from "./Parked.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";
import { pageIn, phonePage as phone } from "./testing/Page.ts";
import { rememberingMeasure, widestWord } from "./TextFit.ts";

const usable = "A standfirst long enough to print under the headline, at more than eighty characters long.";
const fiveSentences = Array.from({ length: 5 }, () => usable).join(" ");
/** Too narrow for two columns, like the smallest iPhone. */
const narrow: LayoutOptions = { ...phone, width: 288 };
const largeText: LayoutOptions = { ...phone, fontScale: 1.5 };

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

describe("layoutEdition", () => {
  it("prints the Front Page, the index, each Section with stories, what got nothing and the end, in that order", () => {
    assert.deepEqual(kinds(layoutEdition(fullBundle(), phone)), [
      "masthead",
      "opening",
      "lead",
      "columns",
      "dailyCorner",
      "sectionIndex",
      "sectionHead",
      "sectionLead",
      "columns",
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

  const full = bundle(
    [item("lead", "tech"), item("front-2", "tech", picture), item("front-3", "world"), item("front-4", "world")],
    { world: ranked(9), tech: ranked(6, "tech") },
  );
  const ranks = [...full.edition.frontPage, ...full.edition.sections.flatMap((section) => section.items)].map(
    (entry) => entry.storyKey,
  );

  it("prints every story once, in one to four columns", () => {
    for (const [width, columns] of [
      [288, 1],
      [370, 2],
      [588, 3],
      [1000, 4],
    ] as const) {
      const rows = layoutEdition(full, { ...phone, width });
      assert.deepEqual(
        rows
          .flatMap(storiesIn)
          .map(({ key }) => key)
          .toSorted(),
        ranks.toSorted(),
        `${columns} columns`,
      );
      assert.equal(Math.max(1, ...rowsOf(rows, "columns").map((row) => row.columns.length)), columns);
    }
  });

  it("keeps rank order in one column, on narrow paper or at large text", () => {
    for (const options of [narrow, largeText, { ...phone, fontScale: 3 }]) {
      const keys = layoutEdition(full, options)
        .flatMap(storiesIn)
        .map(({ key }) => key);
      assert.deepEqual(keys, ranks);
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
    assert.deepEqual(kinds(rows), ["masthead", "opening", "lead", "columns", "dailyCorner", "nothingToday", "end"]);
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

  it("opens with how many stories there are and how long they take to look through", () => {
    const opening = (count: number, standfirst: string | null): unknown => {
      const world = ranked(count).map((entry) => ({ ...entry, article: { ...entry.article, standfirst } }));
      return rowsOf(layoutEdition(bundle([], { world }), narrow), "opening")[0];
    };
    const row = { kind: "opening", key: "opening", cutoff: start, timezone: "Europe/London", parkedCount: 0 };
    assert.deepEqual(opening(2, null), { ...row, storyCount: 2, minutes: 1 });
    // Headlines of two words. The main summary is whole, the next 95 print two sentences and the last four none.
    const long = Array.from({ length: 5 }, () => `Word${" word".repeat(19)}.`).join(" ");
    assert.deepEqual(opening(100, long), {
      ...row,
      storyCount: 100,
      minutes: Math.round((100 * 2 + 100 + 95 * 40) / 200),
    });
  });

  it("ends the Front Page with the moon and the day of the year", () => {
    assert.deepEqual(rowsOf(layoutEdition(fullBundle(), phone), "dailyCorner"), [
      { kind: "dailyCorner", key: "corner", moon: { phase: "lastQuarter", days: -3 }, yearDay: { day: 86, left: 279 } },
    ]);
  });

  it("sets the wide page from a window of 600 points up, with what it holds beside the date and one row at the foot", () => {
    const wide = layoutEdition(fullBundle(), pageIn(1210));
    const opening = { cutoff: start, timezone: "Europe/London", storyCount: 7, minutes: 1, parkedCount: 0 };
    assert.deepEqual(kinds(wide), [
      "masthead",
      "main",
      "columns",
      "foot",
      "sectionHead",
      "main",
      "nothingToday",
      "end",
    ]);
    assert.deepEqual(rowsOf(wide, "masthead")[0]?.opening, opening);
    assert.deepEqual(rowsOf(wide, "foot")[0], {
      kind: "foot",
      key: "foot",
      sections: [{ sectionId: "world", name: "World", page: 2, storyCount: 2 }],
      moon: { phase: "lastQuarter", days: -3 },
      yearDay: { day: 86, left: 279 },
    });
    const narrower = layoutEdition(fullBundle(), pageIn(599));
    assert.deepEqual(rowsOf(narrower, "opening")[0], { kind: "opening", key: "opening", ...opening });
    assert.ok(!("opening" in (narrower[0] as LayoutRow)));
  });

  it("keeps the day in small by itself on a wide page without Sections", () => {
    const rows = layoutEdition(bundle([item("lead", "world"), item("front-2", "tech")], {}), pageIn(1210));
    assert.deepEqual(kinds(rows), ["masthead", "main", "dailyCorner", "nothingToday", "end"]);
  });

  it("sets one column at large text on a wide page as on a phone, with what it holds still in the masthead", () => {
    const rows = layoutEdition(fullBundle(), pageIn(834, 3.1));
    assert.deepEqual(kinds(rows).slice(0, 3), ["masthead", "lead", "story"]);
    assert.equal(rowsOf(rows, "masthead")[0]?.opening?.storyCount, 7);
  });

  it("prints a quiet day as the masthead, a quiet line and the end, with no empty slots", () => {
    const rows = layoutEdition(bundle([], {}), phone);
    assert.deepEqual(kinds(rows), ["masthead", "quietEdition", "end"]);
    assert.equal(rowsOf(rows, "masthead")[0]?.pageCount, null);
  });

  it("keeps a place for the reader's day under what the paper holds, and nothing else changes", () => {
    for (const width of [375, 834]) {
      const [plain, withDay, withWeather] = ([null, "appointments", "weather"] as const).map((yourDay) =>
        layoutEdition(fullBundle(), pageIn(width), [], yourDay),
      ) as [LayoutRow[], LayoutRow[], LayoutRow[]];
      const place = width === 375 ? 2 : 1;
      assert.deepEqual(withDay[place], { kind: "yourDay", key: "yourDay" });
      assert.deepEqual(withDay.toSpliced(place, 1), plain);
      assert.deepEqual(withWeather, withDay);
    }
    const quiet = layoutEdition(bundle([], {}), pageIn(375), [], "appointments");
    assert.deepEqual(kinds(quiet), ["masthead", "yourDay", "quietEdition", "end"]);
  });

  describe("with pages the reader parked", () => {
    const links = printParked(
      ["one", "two"].reduce(
        (parked, name) => park(parked, { url: `https://${name}.example/`, title: name, at: start }),
        nothingParked,
      ),
      { date: "2027-03-27" },
    ).links;

    it("gives them the page after the Front Page, and moves the Sections up by one", () => {
      for (const page of [phone, pageIn(834)]) {
        const plain = layoutEdition(fullBundle(), page);
        const rows = layoutEdition(fullBundle(), page, links);
        const head = kinds(plain).indexOf("sectionHead");
        assert.deepEqual(kinds(rows), kinds(plain).toSpliced(head, 0, "sectionHead", "parkedLink", "parkedLink"));
        assert.deepEqual(
          rowsOf(rows, "sectionHead").map(({ name, page, pageCount }) => [name, page, pageCount]),
          [
            ["Parked", 2, 3],
            ["World", 3, 3],
          ],
        );
        const [index] = [...rowsOf(rows, "sectionIndex"), ...rowsOf(rows, "foot")];
        assert.deepEqual(index?.sections[0], { sectionId: "parked:links", name: "Parked", page: 2, storyCount: 2 });
        assert.equal(rowsOf(rows, "end")[0]?.pageCount, 3);
        const [masthead] = rowsOf(rows, "masthead");
        assert.equal((masthead?.opening ?? rowsOf(rows, "opening")[0])?.parkedCount, 2);
      }
    });

    it("prints them on a quiet day too", () => {
      const rows = layoutEdition(bundle([], {}), phone, links);
      assert.deepEqual(kinds(rows), ["masthead", "quietEdition", "sectionHead", "parkedLink", "parkedLink", "end"]);
      assert.equal(rowsOf(rows, "masthead")[0]?.pageCount, 2);
      assert.equal(rowsOf(rows, "quietEdition")[0]?.parkedCount, 2);
    });
  });

  it("leaves out the lead when the Front Page is empty but a Section is not", () => {
    const rows = layoutEdition(bundle([], { tech: [item("tech-1", "tech")] }), phone);
    assert.deepEqual(kinds(rows).slice(0, 5), ["masthead", "opening", "dailyCorner", "sectionIndex", "sectionHead"]);
  });
});

describe("the Front Page", () => {
  it("names the Section of each story, where it has one", () => {
    const rows = layoutEdition(fullBundle(), phone);
    const stories = rows
      .slice(0, 4)
      .flatMap(storiesIn)
      .toSorted((left, right) => left.key.localeCompare(right.key));
    assert.deepEqual(
      stories.map((story) => story.section),
      ["World", "Technology", "Technology", null, "World"],
    );
  });

  it("sets its other stories in columns, and in a list where only one column fits", () => {
    const under = (options: LayoutOptions): string[] =>
      kinds(layoutEdition(bundle([item("lead", "world"), ...ranked(4)], {}), options)).slice(3, -3);
    assert.deepEqual(under(phone), ["columns"]);
    assert.deepEqual(under(narrow), ["story", "story", "story", "story"]);
  });

  it("prints the whole summary of the lead, but not a last sentence that the feed cut short", () => {
    const lead = (standfirst: string): string | null | undefined =>
      rowsOf(layoutEdition(bundle([item("lead", "world", { standfirst })], {}), phone), "lead")[0]?.story.standfirst;
    assert.equal(lead(fiveSentences), fiveSentences);
    assert.equal(lead(`${usable} After the storm,`), usable);
  });
});

describe("a Section", () => {
  function sectionRows(count: number, options = phone): LayoutRow[] {
    return layoutEdition(bundle([], { world: ranked(count) }), options);
  }

  it("opens with its first story, with or without a picture", () => {
    const rows = layoutEdition(
      bundle([], { world: [item("first", "world"), item("second", "world", picture)] }),
      narrow,
    );
    assert.equal(rowsOf(rows, "sectionLead")[0]?.story.key, "first");
    assert.deepEqual(
      rowsOf(rows, "story").map((row) => row.story.key),
      ["second"],
    );
  });

  it("ends in brief in one column, from six stories on, with four headlines at most", () => {
    const counts = [1, 5, 6, 7, 8, 12].map((count) => {
      const rows = sectionRows(count, narrow);
      const briefs = rowsOf(rows, "briefs").flatMap((row) => row.stories);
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

  it("runs in columns under its main story, without briefs", () => {
    const rows = sectionRows(7);
    assert.deepEqual(kinds(rows).slice(4, -2), ["sectionHead", "sectionLead", "columns"]);
  });

  it("keeps the summaries of its later stories short, and prints them whole at large text", () => {
    const long = { standfirst: fiveSentences };
    const world = [
      item("first", "world", long),
      item("second", "world", long),
      item("third", "world", { ...picture, ...long }),
    ];
    const sentences = (options: LayoutOptions): number[] =>
      layoutEdition(bundle([], { world }), options)
        .flatMap(storiesIn)
        .map(({ standfirst }) => (standfirst ?? "").split(usable).length - 1);
    assert.deepEqual(sentences(narrow), [5, 3, 1]);
    assert.deepEqual(sentences(largeText), [5, 5, 5]);
  });

  it("puts a later story's picture beside its text, or above it at large text", () => {
    const beside = (options: LayoutOptions): boolean | undefined => rowsOf(sectionRows(2, options), "story")[0]?.beside;
    assert.equal(beside(narrow), true);
    assert.equal(beside(largeText), false);
  });

  it("puts the picture above a story whose longest word needs the width of the paper", () => {
    const rows = layoutEdition(
      bundle([], {
        world: [item("first", "world"), item("long", "world", { ...picture, title: "Gemeenteraadsverkiezingen" })],
      }),
      narrow,
    );
    assert.equal(rowsOf(rows, "story")[0]?.beside, false);
  });

  it("prints a last story that the columns had no room for with a small picture, not larger than those above it", () => {
    const stories = [item("main", "world"), ...ranked(4), item("last", "world", { ...picture, standfirst: usable })];
    const last = layoutEdition(bundle([], { world: stories }), phone).find((row) => row.key === "story:last");
    assert.deepEqual(last && last.kind === "story" && [last.beside, last.story.standfirst], [true, usable]);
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
      headlineScale: 1,
      standfirst: usable,
      section: "World",
      source: "Name of world-source",
      imageUrl: "https://images.example/1.jpg",
      url: "https://world-source.example/only",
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

describe("a very long word", () => {
  const words = [
    "gerçekleştirilemeyeceğinden",
    "Rechtsschutzversicherungsgesellsch",
    "Arbeidsongeschiktheidsverzekering",
  ];

  it("is set smaller where it is wider than the paper, but always larger than the text under it", () => {
    const { lead, sectionLead, across, brief } = phone.measures;
    const measure = rememberingMeasure();
    for (const title of words) {
      const long = (id: string): EditionItem => item(id, "world", { title });
      const stories = { world: ["1", "2", "3", "4", "5", "6"].map(long) };
      for (const width of [288, 343, 408]) {
        for (const fontScale of [1, 1.2, 1.5, 2, 3.1]) {
          const rows = layoutEdition(bundle([long("lead")], stories), { ...phone, width, fontScale });
          const sizeIn = { lead, sectionLead, columns: across.headline, story: across.headline, briefs: brief };
          const printed = rows.flatMap((row) =>
            row.kind in sizeIn
              ? storiesIn(row).map((story) => ({ story, headline: sizeIn[row.kind as keyof typeof sizeIn] }))
              : [],
          );
          assert.equal(printed.length, 7);
          for (const { story, headline } of printed) {
            const size = headline.size * Math.min(fontScale, headline.maxScale) * story.headlineScale;
            const under = headline.above.size * Math.min(fontScale, headline.above.maxScale);
            const where = `${title} at ${width} points and ${fontScale} times`;
            assert.ok(size > under, `${where}: ${size} above ${under}`);
            assert.ok(widestWord(measure(title, headline), size) <= width || size < under * 1.06, where);
          }
        }
      }
    }
  });

  it("stays whole on every iPhone from 375 points wide at the default text size", () => {
    const measure = rememberingMeasure();
    for (const title of words) {
      const [lead] = layoutEdition(bundle([item("lead", "world", { title })], {}), { ...phone, width: 343 }).flatMap(
        storiesIn,
      );
      assert.ok(
        widestWord(
          measure(title, phone.measures.lead),
          phone.measures.lead.size * (lead as PrintedStory).headlineScale,
        ) <= 343,
      );
    }
  });
});
