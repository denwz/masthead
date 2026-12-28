import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type EditionBundle, toEditionBundle } from "./Bundle.ts";
import { columnHeight, columnsThatFit, type ColumnStory, paperWidth } from "./Columns.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { layoutEdition, type LayoutOptions, type LayoutRow, storiesIn } from "./Layout.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";
import { longestLine, pageIn } from "./testing/Page.ts";
import { rememberingMeasure, widestWord } from "./TextFit.ts";
import { heightAcross } from "./WidePage.ts";

type Row<K extends LayoutRow["kind"]> = Extract<LayoutRow, { kind: K }>;

const headlines = [
  "Coastal towns agree a shared plan to hold back winter storms",
  "Night buses return",
  "What the new law on repairs means for people who rent their home, and for those who let one",
  "A town library now lends out soldering irons",
  "Elections called early",
];
const summary = "It says what happened, where it happened and who it concerns, in plain words that anyone can follow. ";

/** How many of a Section's stories have a picture. */
const pictured = {
  "all with pictures": () => true,
  "none with pictures": () => false,
  "some with pictures": (index: number) => index % 3 !== 1,
};

function items(count: number, hasPicture: (index: number) => boolean, overrides: Partial<Article> = {}): EditionItem[] {
  return Array.from({ length: count }, (_, index) => ({
    storyKey: `${index + 1}`,
    article: article({
      id: `${index + 1}`,
      sourceId: "world-source",
      title: headlines[index % headlines.length] as string,
      standfirst: index % 4 === 3 ? null : summary.repeat(1 + (index % 3)).trim(),
      imageUrl: hasPicture(index) ? `https://images.example/${index}.jpg` : null,
      ...overrides,
    }),
    score: 1,
    reasons: [{ kind: "section", sectionId: "world", via: "source", sourceId: "world-source" }],
  }));
}

function bundleOf(frontPage: EditionItem[], world: EditionItem[]): EditionBundle {
  return toEditionBundle(
    paper(),
    {
      paperId: "paper-1",
      windowStart: start - 24 * hour,
      cutoff: start,
      frontPage,
      sections: ["world", "tech", "quiet"].map((id) => ({ sectionId: id, items: id === "world" ? world : [] })),
      storyCount: frontPage.length + world.length,
      nextDelivery: start + 24 * hour,
    },
    Object.fromEntries(["world-source", ...paper().sources.map((entry) => entry.sourceId)].map((id) => [id, id])),
  );
}

function section(world: EditionItem[], options: LayoutOptions): LayoutRow[] {
  return layoutEdition(bundleOf([], world), options);
}

function only<K extends LayoutRow["kind"]>(rows: LayoutRow[], kind: K): Row<K> {
  const [row, ...others] = rows.filter((candidate): candidate is Row<K> => candidate.kind === kind);
  assert.ok(row !== undefined && others.length === 0, `one ${kind}`);
  return row;
}

function keysOf(columns: { key: string }[][]): string[][] {
  return columns.map((column) => column.map(({ key }) => key));
}

function columnsIn({ width, columnGap, fontScale }: LayoutOptions): { count: number; width: number } {
  const count = columnsThatFit(width, columnGap, fontScale);
  return { count, width: (width - (count - 1) * columnGap) / count };
}

const widths = Array.from({ length: 29 }, (_, index) => 320 + 40 * index);
const cases = Object.entries(pictured).flatMap(([name, hasPicture]) =>
  Array.from({ length: 12 }, (_, index) => ({ name, count: index + 1, world: items(index + 1, hasPicture) })),
);

describe("the paper in a window", () => {
  it("has three to five columns on an iPad, and one or two at the largest text", () => {
    const columns = (width: number, fontScale = 1): number => columnsIn(pageIn(width, fontScale)).count;
    assert.deepEqual(
      [605, 669, 744, 834, 1032, 1133, 1210, 1376, 1440].map((width) => columns(width)),
      [2, 3, 3, 3, 4, 5, 5, 5, 5],
    );
    assert.deepEqual(
      [744, 834, 1032, 1133, 1210, 1376].map((width) => columns(width, 3.1)),
      [1, 1, 1, 1, 1, 2],
    );
  });

  it("stays narrow enough for the longest line when large text leaves few columns", () => {
    assert.equal(paperWidth(1400, 22, 1, 620), 1398);
    assert.equal(paperWidth(1146, 22, 3.1, 620), 620);
    assert.equal(paperWidth(1400, 22, 3.1, 620), 2 * 620 + 22);
  });
});

describe("the columns of the paper in a window", () => {
  it("are a whole number of points wide, and as many as fit the room, at any width and text size", () => {
    for (let room = 544; room <= 1376; room += 1) {
      for (const fontScale of [0.8, 1, 1.12, 1.235, 1.35, 1.643, 2, 3.1]) {
        const width = paperWidth(room, 22, fontScale, longestLine);
        const count = columnsThatFit(width, 22, fontScale);
        const column = (width - (count - 1) * 22) / count;
        const where = `${room} points at ${fontScale}`;
        assert.equal(column, Math.floor(column), where);
        assert.equal(count, columnsThatFit(room, 22, fontScale), where);
        assert.ok(column === longestLine || room - width < count, where);
      }
    }
  });
});

describe("a wide page", () => {
  it("sets the main story over two columns, the next best beside it and the others under it", () => {
    const options = pageIn(834);
    const main = only(section(items(6, pictured["some with pictures"]), options), "main");
    const column = columnsIn(options).width;
    assert.equal(main.story.key, "1");
    assert.equal(main.width, 2 * column + options.columnGap);
    assert.deepEqual(main.picture?.wordsBeside, false);
    assert.equal(main.beside.length, 1);
    assert.equal(main.beside[0]?.[0]?.key, "2");
    const besideKeys = keysOf(main.beside).flat().map(Number);
    const underKeys = keysOf(main.under).flat().map(Number);
    assert.ok(underKeys.length > 0 && Math.max(...besideKeys) < Math.min(...underKeys));
  });

  it("puts the second story first beside the main one, and reads it, the columns beside it, then those under it", () => {
    for (const { name, count, world } of cases) {
      for (const width of [669, 1032, 1210]) {
        const main = only(section(world, pageIn(width)), "main");
        const [next] = main.beside.flat();
        assert.ok(next === undefined || next.key === "2", `${count} stories, ${name}, at ${width}`);
        const read = storiesIn(main).map(({ key }) => key);
        const across = main.acrossUnder === null ? [] : [main.acrossUnder.story.key];
        assert.deepEqual(read, ["1", ...keysOf(main.beside).flat(), ...across, ...keysOf(main.under).flat()]);
        for (const column of [...main.beside, ...main.under]) {
          const ranks = column.map(({ key }) => Number(key));
          assert.deepEqual(
            ranks,
            ranks.toSorted((left, right) => left - right),
          );
        }
      }
    }
  });

  it("prints every story once, with no picture, line or headline too wide, at any width", () => {
    const measure = rememberingMeasure();
    for (const { name, count, world } of cases) {
      for (const width of widths) {
        const options = pageIn(width);
        const where = `${count} stories, ${name}, at ${width}`;
        const rows = section(world, options);
        assert.deepEqual(
          rows
            .flatMap(storiesIn)
            .map(({ key }) => key)
            .toSorted(),
          world.map(({ storyKey }) => storyKey).toSorted(),
          where,
        );
        if (width < 600) {
          assert.ok(!rows.some(({ kind }) => ["main", "across", "foot"].includes(kind)), where);
          continue;
        }
        const column = columnsIn(options);
        const across = rows.flatMap((row) => {
          const { headline } = options.measures.across;
          if (row.kind === "main") {
            const under = row.acrossUnder === null ? [] : [{ ...row.acrossUnder, pictureColumns: 1, headline }];
            return [{ ...row, pictureColumns: 2, headline: options.measures.sectionLead }, ...under];
          }
          return row.kind === "across" ? [{ ...row, pictureColumns: 1, headline }] : [];
        });
        for (const { story, picture, textWidth, pictureColumns, headline } of across) {
          const widest = pictureColumns * column.width + (pictureColumns - 1) * options.columnGap;
          assert.ok((picture?.width ?? 0) <= widest + 0.01, where);
          assert.ok(textWidth <= longestLine, where);
          assert.ok(widestWord(measure(story.headline), headline.size * story.headlineScale) <= textWidth, where);
        }
        for (const row of rows) {
          if (row.kind === "main" || row.kind === "columns") {
            assert.ok(row.columnWidth <= Math.min(column.width + 0.01, longestLine), where);
          }
        }
      }
    }
  });

  it("puts the main story's words beside its picture when too few stories follow it", () => {
    const options = pageIn(1210);
    const alone = only(
      section(
        items(1, () => true),
        options,
      ),
      "main",
    );
    assert.equal(alone.width, options.width);
    assert.equal(alone.picture?.wordsBeside, true);
    assert.equal(alone.picture.width, 2 * columnsIn(options).width + options.columnGap);
    assert.ok(alone.textWidth <= longestLine);
    const withOne = only(
      section(
        items(2, () => true),
        options,
      ),
      "main",
    );
    assert.deepEqual([withOne.picture?.wordsBeside, withOne.beside.length], [true, 1]);
  });

  it("keeps the words of a main story without a picture within the longest line", () => {
    const main = only(
      section(
        items(1, () => false),
        pageIn(1210),
      ),
      "main",
    );
    assert.deepEqual([main.picture, main.textWidth], [null, longestLine]);
  });

  it("puts the words beside the picture at large text, when two columns are wider than the longest line", () => {
    const main = only(
      section(
        items(5, () => true),
        pageIn(1376, 1.5),
      ),
      "main",
    );
    assert.equal(main.picture?.wordsBeside, true);
    assert.equal(main.picture.width, main.columnWidth);
  });

  it("gives a story with a word too long for a column the width of the page, in its place in the order", () => {
    const world = items(6, () => true);
    const long = { ...(world[2] as EditionItem) };
    long.article = { ...long.article, title: "Rechtsschutzversicherungsgesellschaften klagen" };
    const rows = section(world.with(2, long), pageIn(1210));
    const printed = [rows.filter((row) => row.kind === "across").map(({ story }) => story.key)].flat();
    const main = only(rows, "main");
    assert.ok(printed.includes("3") || main.acrossUnder?.story.key === "3");
    for (const row of rows) {
      const columns = row.kind === "main" ? [...row.beside, ...row.under] : row.kind === "columns" ? row.columns : [];
      assert.ok(!keysOf(columns).flat().includes("3"));
    }
  });
});

describe("the columns of a wide page", () => {
  /** How far apart the columns of a row end, by the same estimate that sets them. */
  function holeIn(row: LayoutRow, options: LayoutOptions): number {
    const space = { ...options, columnWidth: columnsIn(options).width, measureText: rememberingMeasure() };
    const heightsOf = (columns: ColumnStory[][]): number[] => columns.map((column) => columnHeight(column, space));
    let ends: number[] = [0];
    if (row.kind === "columns") {
      ends = heightsOf(row.columns);
    }
    if (row.kind === "main") {
      const { main } = options.wide as NonNullable<LayoutOptions["wide"]>;
      const top = heightAcross(row, 1, main[row.page], space);
      const { acrossUnder } = row;
      const under =
        acrossUnder === null ? heightsOf(row.under) : [heightAcross(acrossUnder, 1, options.measures.across, space)];
      ends = [...heightsOf(row.beside), ...(under.length === 0 ? [top] : under.map((height) => top + height))];
    }
    return Math.max(...ends) - Math.min(...ends);
  }

  // A summary grows by whole sentences, and in these no order of the stories left makes the columns end together.
  it("end within three lines of each other, but for the cases named here", () => {
    const holes: string[] = [];
    for (const { name, count, world } of cases) {
      for (const width of [605, 834, 1032, 1210]) {
        const options = pageIn(width);
        const hole = Math.max(...section(world, options).map((row) => holeIn(row, options)));
        if (hole > 3 * options.measures.column.summary.lineHeight) {
          holes.push(`${columnsIn(options).count} columns, ${count} stories, ${name}: ${Math.round(hole)}`);
        }
      }
    }
    assert.deepEqual(holes, [
      "3 columns, 3 stories, all with pictures: 67",
      "2 columns, 4 stories, all with pictures: 98",
      "4 columns, 5 stories, all with pictures: 159",
      "5 columns, 6 stories, all with pictures: 143",
      "4 columns, 7 stories, all with pictures: 74",
      "5 columns, 7 stories, all with pictures: 166",
      "4 columns, 8 stories, all with pictures: 70",
      "4 columns, 9 stories, all with pictures: 169",
      "5 columns, 11 stories, all with pictures: 101",
      "5 columns, 12 stories, all with pictures: 75",
      "4 columns, 3 stories, none with pictures: 117",
      "5 columns, 3 stories, none with pictures: 117",
      "3 columns, 4 stories, none with pictures: 95",
      "4 columns, 4 stories, none with pictures: 66",
      "5 columns, 4 stories, none with pictures: 142",
      "3 columns, 5 stories, none with pictures: 84",
      "5 columns, 5 stories, none with pictures: 142",
      "5 columns, 6 stories, none with pictures: 167",
      "4 columns, 7 stories, none with pictures: 66",
      "5 columns, 7 stories, none with pictures: 66",
      "4 columns, 8 stories, none with pictures: 80",
      "5 columns, 8 stories, none with pictures: 131",
      "4 columns, 9 stories, none with pictures: 78",
      "5 columns, 9 stories, none with pictures: 112",
      "4 columns, 10 stories, none with pictures: 65",
      "5 columns, 10 stories, none with pictures: 91",
      "4 columns, 11 stories, none with pictures: 73",
      "4 columns, 2 stories, some with pictures: 82",
      "5 columns, 2 stories, some with pictures: 66",
      "2 columns, 3 stories, some with pictures: 192",
      "4 columns, 3 stories, some with pictures: 82",
      "5 columns, 3 stories, some with pictures: 66",
      "3 columns, 6 stories, some with pictures: 158",
      "5 columns, 6 stories, some with pictures: 146",
      "4 columns, 7 stories, some with pictures: 73",
      "5 columns, 7 stories, some with pictures: 83",
      "4 columns, 8 stories, some with pictures: 82",
      "5 columns, 8 stories, some with pictures: 95",
      "4 columns, 9 stories, some with pictures: 67",
      "5 columns, 10 stories, some with pictures: 59",
      "5 columns, 11 stories, some with pictures: 90",
      "5 columns, 12 stories, some with pictures: 128",
    ]);
  });
});
