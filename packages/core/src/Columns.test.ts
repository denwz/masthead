import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  columnPictures,
  type ColumnSpace,
  columnsThatFit,
  headlineScale,
  inColumns,
  type StoryBlock,
} from "./Columns.ts";
import type { PrintedStory } from "./Layout.ts";
import { phonePage } from "./testing/Page.ts";
import { lineCount, rememberingMeasure, textWidth, widestWord } from "./TextFit.ts";

const sentence = "The council agreed on a plan for the harbour.";
const summary = Array.from({ length: 9 }, () => sentence).join(" ");

function space(columns: number, columnWidth = 177): ColumnSpace {
  return {
    columns,
    columnWidth,
    columnGap: 16,
    fontScale: 1,
    measures: phonePage.measures,
    measureText: rememberingMeasure(),
    pictures: columnPictures,
  };
}

function story(key: string, overrides: Partial<PrintedStory> = {}): PrintedStory {
  return {
    key,
    template: "brief",
    headline: "Coastal towns agree a shared plan",
    headlineScale: 1,
    standfirst: null,
    section: null,
    source: "The Kellam Courier",
    imageUrl: null,
    url: `https://news.example/${key}`,
    reading: { language: null, fromRight: false },
    ...overrides,
  };
}

const pictured = { imageUrl: "https://images.example/1.jpg" };
const withSummary = { standfirst: summary };

function stories(count: number, overrides: Partial<PrintedStory> = {}): PrintedStory[] {
  return Array.from({ length: count }, (_, index) => story(`${index + 1}`, overrides));
}

/** A block as keys: the story across, then each column from its top. */
function keysOf({ across, columns }: StoryBlock): (string | string[])[] {
  return [...(across === null ? [] : [across.story.key]), ...columns.map((column) => column.map(({ key }) => key))];
}

function keys(placed: PrintedStory[], columnSpace = space(2)): (string | string[])[][] {
  return inColumns(placed, columnSpace).map(keysOf);
}

/** How many sentences of the summary a story prints. */
function sentences(placed: PrintedStory | undefined): number {
  return placed?.standfirst?.split(sentence).slice(1).length ?? 0;
}

describe("columnsThatFit", () => {
  it("gives most iPhones two columns, and very narrow ones and large text one", () => {
    assert.deepEqual(
      [288, 343, 361, 398, 408].map((width) => columnsThatFit(width, 16, 1)),
      [1, 2, 2, 2, 2],
    );
    assert.deepEqual([columnsThatFit(370, 16, 1.5), columnsThatFit(370, 16, 3.1)], [1, 1]);
  });

  it("needs wider columns on wide paper, and never gives more than four", () => {
    assert.deepEqual(
      [500, 529, 530, 915, 916, 1400].map((width) => columnsThatFit(width, 16, 1)),
      [2, 2, 3, 3, 4, 4],
    );
  });

  it("does not add columns for smaller text", () => {
    assert.equal(columnsThatFit(288, 16, 0.8), 1);
  });
});

describe("headlineScale", () => {
  const { headline } = phonePage.measures.across;
  const scaleOf = (text: string, fontScale: number, width: number): number =>
    headlineScale(rememberingMeasure()(text, headline), headline, fontScale, width);

  it("keeps a word whole a little before its estimated width is reached", () => {
    const width = widestWord(rememberingMeasure()("Gemeenteraadsverkiezingen", headline), headline.size);
    assert.equal(scaleOf("Gemeenteraadsverkiezingen in maart", 1, width * 1.1), 1);
    assert.ok(scaleOf("Gemeenteraadsverkiezingen in maart", 1, width * 1.08) < 1);
  });

  it("never sets a headline as small as the text under it, at any text size", () => {
    for (const fontScale of [0.8, 1, 1.5, 2, 3.1]) {
      const size = headline.size * Math.min(fontScale, headline.maxScale);
      const summarySize = 15 * Math.min(fontScale, 2);
      for (const word of ["Gemeenteraadsverkiezingen", "Rechtsschutzversicherungsgesellschaften"]) {
        assert.ok(scaleOf(word, fontScale, 288) * size > summarySize, `${word} at ${fontScale}`);
      }
    }
  });
});

describe("inColumns", () => {
  it("gives each story to the column that ends highest, best first", () => {
    assert.deepEqual(keys(stories(4)), [
      [
        ["1", "3"],
        ["2", "4"],
      ],
    ]);
    assert.deepEqual(keys(stories(6), space(3)), [
      [
        ["1", "4"],
        ["2", "5"],
        ["3", "6"],
      ],
    ]);
    const tallFirst = [story("1", { ...pictured, ...withSummary }), ...stories(4, withSummary).slice(1), story("5")];
    assert.deepEqual(keys(tallFirst)[0]?.[0], ["1", "4"]);
  });

  it("puts no more than three stories in a column of one row", () => {
    assert.deepEqual(
      inColumns(stories(14), space(2)).map(({ columns }) => columns.map((column) => column.length)),
      [
        [3, 3],
        [2, 2],
        [2, 2],
      ],
    );
    const uneven = [story("1", { ...pictured, headline: "A headline of many more words than the others here have" })];
    for (const { columns } of inColumns([...uneven, ...stories(6).slice(1)], space(2))) {
      assert.ok(columns.every((column) => column.length <= 3));
    }
  });

  it("prints nothing for no stories", () => {
    assert.deepEqual(inColumns([], space(2)), []);
  });

  it("sets a single story across the page", () => {
    const [block] = inColumns([story("1")], space(2));
    assert.deepEqual([block?.across?.width, block?.across?.story.key, block?.columns], [370, "1", []]);
  });

  it("gives too few stories fewer, wider columns", () => {
    const [block, ...more] = inColumns(stories(3), space(4));
    assert.deepEqual(more, []);
    assert.deepEqual(block && keysOf(block), [["1"], ["2"], ["3"]]);
    assert.equal(block?.columnWidth, (4 * 177 + 3 * 16 - 2 * 16) / 3);
  });

  it("does the same for stories that would leave a hole in the narrowest columns", () => {
    const [block] = inColumns(stories(4, pictured), space(3));
    assert.deepEqual(block && keysOf(block), [
      ["1", "3"],
      ["2", "4"],
    ]);
  });

  it("sets the first across when the others end closer together without it", () => {
    assert.deepEqual(keys(stories(3)), [["1"], [["2"], ["3"]]]);
    assert.deepEqual(keys([story("1", pictured), story("2")]), [["1"], ["2"]]);
  });

  it("puts as many stories beside a tall one across as end with it", () => {
    const long = { ...pictured, ...withSummary, headline: "Gemeenteraadsverkiezingen" };
    const next = stories(5, withSummary).slice(1);
    assert.deepEqual(keys([story("1", long), ...next], space(3)), [
      ["1", ["2", "3"]],
      [["4"], ["5"]],
    ]);
  });

  it("gives a story across the whole width when those beside it would end far below or above it", () => {
    const long = { headline: "Gemeenteraadsverkiezingen" };
    assert.deepEqual(keys([story("1", long), story("2", { ...pictured, ...withSummary })], space(3)), [["1"], ["2"]]);
    assert.deepEqual(keys([story("1", { ...pictured, ...long }), story("2")], space(3)), [["1"], ["2"]]);
  });

  it("fills a column with more summary first, then with a taller picture", () => {
    const [text] = inColumns([story("1", { ...pictured }), story("2", withSummary)], space(2));
    assert.ok(sentences(text?.columns[1]?.[0]) > 1);
    const taller = "Coastal towns agree a shared plan to hold back winter storms and floods";
    const [pictures] = inColumns([story("1", { ...pictured, headline: taller }), story("2", pictured)], space(2));
    const [first, second] = pictures?.columns.flat().map(({ pictureHeight }) => pictureHeight ?? 0) ?? [];
    assert.equal(first, 133);
    assert.ok((second ?? 0) > 133 && (second ?? 0) <= 133 * 1.2 + 1);
  });

  it("measures with the reader's text size", () => {
    const pair = [story("1", pictured), story("2", withSummary)];
    const besideIt = (fontScale: number): number =>
      sentences(inColumns(pair, { ...space(2), fontScale })[0]?.columns[1]?.[0]);
    assert.ok(besideIt(1.3) < besideIt(1));
  });

  it("expects a headline to take more lines at a larger text size", () => {
    const headline =
      "Coastal towns agree a shared plan to hold back winter storms and the floods that follow, and ask for help";
    const pair = [story("1", { headline }), story("2", withSummary)];
    const besideIt = (fontScale: number): number =>
      sentences(inColumns(pair, { ...space(2), fontScale })[0]?.columns[1]?.[0]);
    assert.deepEqual([besideIt(1), besideIt(1.3)], [2, 3]);
  });

  it("sets a story with a word too long for its column across, in its place in the order", () => {
    const long = { headline: "Gemeenteraadsverkiezingen in maart" };
    const placed = [...stories(2), story("3", long), ...stories(5).slice(3)];
    assert.deepEqual(keys(placed), [[["1"], ["2"]], ["3"], [["4"], ["5"]]]);
    const [block] = inColumns([story("1", long)], space(2));
    assert.equal(block?.across?.story.headlineScale, 1);
  });

  it("gives a long word as many columns as it needs, with the next stories beside it", () => {
    const word = "Muvaffakiyetsizleştiricileştiriveremeyebilecekler";
    const placed = [story("1", { headline: word }), ...stories(4).slice(1)];
    const [block] = inColumns(placed, space(5));
    assert.equal(block?.across?.width, 3 * 177 + 2 * 16);
    assert.deepEqual(block && keysOf(block).slice(1).flat(), ["2", "3"]);
  });

  describe("summaries", () => {
    const inColumn = (standfirst: string): string | null | undefined =>
      inColumns(stories(2, { standfirst }), space(2))[0]?.columns[0]?.[0]?.standfirst;
    const across = (standfirst: string): string | null | undefined =>
      inColumns([story("1", { standfirst })], space(2))[0]?.across?.story.standfirst;
    const lines = (count: number, width: number, size: number): string => {
      const text = `${"word ".repeat(Math.floor((count * width) / textWidth("word ", size))).trim()}.`;
      return `W${text.slice(1)}`;
    };

    it("start with the sentences that fit in three lines", () => {
      assert.equal(inColumn(`Short one. Second one. ${lines(3, 177, 15)}`), "Short one. Second one.");
    });

    it("give a longer first sentence up to seven lines", () => {
      const long = lines(5, 177, 15);
      assert.equal(inColumn(`${long} ${lines(3, 177, 15)}`), long);
      assert.equal(inColumn(lines(8, 177, 15)), null);
      assert.equal(across(`${lines(5, 370, 16)} ${lines(3, 370, 16)}`), lines(5, 370, 16));
      assert.equal(across(lines(8, 370, 16)), null);
    });

    it("get up to eight lines to fill a column, also where the first sentence was too long at first", () => {
      const beside = (headline: string, standfirst: string): string | null | undefined =>
        inColumns([story("1", { ...pictured, headline }), story("2", { standfirst })], space(2))[0]?.columns[1]?.[0]
          ?.standfirst;
      const eight = lines(7.6, 177, 15);
      assert.equal(
        beside("Coastal towns agree a shared plan to hold back winter storms and floods that follow", eight),
        eight,
      );
      const twoLines = "Coastal towns agree a shared plan to hold back the sea";
      const level = [story("1", { headline: twoLines }), story("2", { standfirst: eight })];
      assert.equal(inColumns(level, space(2))[0]?.columns[1]?.[0]?.standfirst, null);
      const tall = "Coastal towns agree a shared plan to hold back winter storms and the floods that follow";
      const words = Array.from({ length: 40 }, () => "Word.").join(" ");
      const printed = beside(tall, words) ?? "";
      assert.equal(lineCount(rememberingMeasure()(printed), 14, 177), 8);
    });

    it("stay as they are where the next sentence finds no room", () => {
      const [block] = inColumns([story("1", withSummary), story("2", withSummary)], space(2));
      assert.deepEqual(block?.columns.flat().map(sentences), [1, 1]);
    });
  });
});
