import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type EditionBundle, toEditionBundle } from "./Bundle.ts";
import { columnHeight, columnPictures, columnsThatFit, type ColumnStory, paperWidth } from "./Columns.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { layoutEdition, type LayoutOptions, type LayoutRow, storiesIn, type YourDayHolds } from "./Layout.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";
import { longestLine, pageIn } from "./testing/Page.ts";
import { nothingParked, park } from "./Parked.ts";
import { rememberingMeasure, widestWord } from "./TextFit.ts";
import { fitOf, heightAcross, type LaterBlock } from "./WidePage.ts";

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
  it("has three or four columns on an iPad, and one or two at the largest text", () => {
    const columns = (width: number, fontScale = 1): number => columnsIn(pageIn(width, fontScale)).count;
    assert.deepEqual(
      [605, 669, 744, 834, 1032, 1133, 1210, 1376, 1440].map((width) => columns(width)),
      [3, 3, 3, 3, 4, 4, 4, 4, 4],
    );
    assert.deepEqual(
      [744, 834, 1032, 1133, 1210, 1376].map((width) => columns(width, 3.1)),
      [1, 1, 2, 2, 2, 2],
    );
  });

  it("stays narrow enough for the longest line when large text leaves few columns", () => {
    assert.equal(paperWidth(1400, 22, 1, 620), 1398);
    assert.equal(paperWidth(900, 22, 3.1, 620), 620);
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
          assert.ok(
            widestWord(measure(story.headline, headline), headline.size * story.headlineScale) <= textWidth,
            where,
          );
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

describe("a Front Page in four columns", () => {
  const five = items(5, () => true, { standfirst: summary.repeat(2).trim() });
  const waiting = ["one", "two", "three", "four", "five"].reduce(
    (parked, name) => park(parked, { url: `https://${name}.example/`, title: name, at: start }),
    nothingParked,
  ).links;
  const front = (parkedCount: number, yourDay: YourDayHolds | null, width = 1194): LayoutRow[] =>
    layoutEdition(
      bundleOf(
        five,
        items(2, () => false),
      ),
      pageIn(width),
      waiting.slice(0, parkedCount),
      yourDay,
    );

  /** How far down the Front Page its lowest headline ends, by the same estimate that sets it. */
  function lowestHeadline(rows: LayoutRow[], options: LayoutOptions): number {
    const news = rows.flatMap((row) => (row.kind === "frontWithSide" ? row.rows : [row]));
    const [main, ...later] = news.filter(({ kind }) => ["main", "columns", "across"].includes(kind));
    assert.equal([main, ...later].flatMap((row) => storiesIn(row as LayoutRow)).length, 5);
    const { columnWidth } = main as Row<"main">;
    const measures = (options.wide as NonNullable<LayoutOptions["wide"]>).main.front;
    const space = { ...options, columnWidth, measureText: rememberingMeasure() };
    return fitOf({ main: main as Row<"main">, later: later as LaterBlock[] }, measures, space).headline;
  }

  it("has all five headlines on the first screen of a tablet on its side and of a computer", () => {
    // As long as the headlines and summaries of a real morning.
    const texts = [
      ["Harbour minister: 2027 Will Deliver for the Coast", [124]],
      ["A village fighting over a new mine in the hills is using old letters to win its neighbours over", [158]],
      ["Team finds ‘maps’ in unexpected places in the archive", [137]],
      ["When it comes to new bridges, some say the river looks tame. Others see a much wilder water", [108, 26]],
      ["Meeting the Tide and Building the Ferry Port in 2027", [142, 148]],
    ] as const;
    const longest = "The harbour’s wind energy ambition collides with the island’s endangered white dolphins";
    const sentence = (length: number): string =>
      `It ${"says what happened and where ".repeat(9).slice(0, length - 5)}so.`;
    const morning = five.map((item, index) => {
      const [title, lengths] = texts[index] as (typeof texts)[number];
      const standfirst = lengths.map(sentence).join(" ");
      return { ...item, article: { ...item.article, title, standfirst } };
    });
    const [short, ...others] = morning as [EditionItem, ...EditionItem[]];
    const bare = { ...short, article: { ...short.article, imageUrl: null } };
    const long = { ...short, article: { ...short.article, title: longest } };
    // An iPad's status bar takes 24 points of its window. Above the stories are the nameplate and the date.
    const windows = [
      [1080, 810 - 24],
      [1180, 820 - 24],
      [1194, 834 - 24],
      [1210, 834 - 24],
      [1376, 1032 - 24],
      [1440, 900],
    ] as const;
    for (const [width, height] of windows) {
      for (const main of [short, bare, long]) {
        // The smallest iPad has too little room for a long main headline beside the reader's own column.
        for (const parkedCount of width < 1100 ? [0] : [0, 3]) {
          const options = pageIn(width);
          const stories = bundleOf([main, ...others], []);
          const end = lowestHeadline(
            layoutEdition(stories, options, waiting.slice(0, parkedCount), parkedCount > 0 ? "appointments" : null),
            options,
          );
          // The estimate is up to 8 points short of what an iPad shows.
          const room = height - 232 - 8;
          assert.ok(end <= room, `${width}, ${parkedCount} parked: ${Math.round(end)} of ${room}`);
        }
      }
    }
  });

  it("puts a second story under the main one when it would leave a hole beside it", () => {
    const [first, second] = five as [EditionItem, EditionItem];
    const brief = { ...second, article: { ...second.article, imageUrl: null, standfirst: null } };
    const long = { ...first, article: { ...first.article, standfirst: summary.repeat(8).trim() } };
    const rows = layoutEdition(bundleOf([long, brief], []), pageIn(1180));
    const main = rows[1] as Row<"main">;
    assert.deepEqual([main.beside, main.picture?.wordsBeside, rows[2]?.kind], [[], true, "across"]);
    assert.ok((main.story.standfirst as string).length < summary.length * 4);
  });

  it("gives up pictures in columns before the main one, and those before its headlines leave the first screen", () => {
    const long = "The harbour’s wind energy ambition collides with the island’s endangered white dolphins";
    const pictures = (title: string): [boolean, number] => {
      const titled = five.map((item) => ({ ...item, article: { ...item.article, title } }));
      const main = layoutEdition(bundleOf(titled, []), pageIn(1180))[1] as Row<"main">;
      return [main.picture !== null, main.beside.flat().filter(({ pictureHeight }) => pictureHeight !== null).length];
    };
    assert.deepEqual(
      [pictures("Ferries"), pictures(long)],
      [
        [true, 2],
        [true, 1],
      ],
    );
  });

  it("holds the reader's day and up to three parked pages beside the news, which then has three columns", () => {
    const { side, rows, width } = only(front(3, "appointments"), "frontWithSide");
    const column = columnsIn(pageIn(1194)).width;
    assert.deepEqual([side.width, side.hasYourDay, side.parked.length], [column, true, 3]);
    assert.equal(width, 3 * column + 2 * 22);
    assert.deepEqual(
      rows
        .flatMap(storiesIn)
        .map(({ key }) => key)
        .toSorted(),
      ["1", "2", "3", "4", "5"],
    );
    assert.equal(rows.flatMap(storiesIn)[0]?.imageUrl, null);
    const kinds = front(3, "appointments").map(({ kind }) => kind);
    assert.ok(!kinds.includes("yourDay") && !kinds.includes("parkedLink"));
    assert.deepEqual(
      only(front(3, "appointments"), "foot").sections.map(({ name, page }) => [name, page]),
      [["World", 2]],
    );
  });

  it("prints two lines of the main story's summary beside them, three for a long first sentence, or none", () => {
    const summaryOf = (standfirst: string | null): string | null | undefined => {
      const [lead, ...others] = five as [EditionItem, ...EditionItem[]];
      const first = { ...lead, article: { ...lead.article, standfirst } };
      return only(
        layoutEdition(bundleOf([first, ...others], []), pageIn(1194), [], "appointments"),
        "frontWithSide",
      ).rows.flatMap(storiesIn)[0]?.standfirst;
    };
    const long = `It says ${"what happened and where ".repeat(6)}today.`;
    assert.equal(summaryOf(summary.repeat(3).trim()), summary.trim());
    assert.equal(summaryOf(long), long);
    assert.equal(summaryOf(`${long.slice(0, -1)} ${long}`), null);
  });

  it("gives more parked pages than that a page of their own", () => {
    const rows = front(4, "appointments");
    assert.deepEqual(only(rows, "frontWithSide").side.parked, []);
    assert.equal(rows.filter(({ kind }) => kind === "parkedLink").length, 4);
    assert.equal(only(front(4, null), "frontWithSide").side.parked.length, 4);
    assert.ok(!front(5, null).some(({ kind }) => kind === "frontWithSide"));
  });

  it("puts the last story under the reader's day when no parked page stands there, if it fits and two others stay beside the main one", () => {
    for (const parkedCount of [0, 4]) {
      const { side, rows } = only(front(parkedCount, "appointments"), "frontWithSide");
      assert.deepEqual([side.story?.key, side.story?.pictureHeight], ["5", Math.round((side.width * 9) / 16)]);
      assert.deepEqual(
        rows
          .flatMap(storiesIn)
          .map(({ key }) => key)
          .toSorted(),
        ["1", "2", "3", "4"],
      );
    }
    assert.equal(only(front(1, "appointments"), "frontWithSide").side.story, null);
    assert.equal(only(front(1, null), "frontWithSide").side.story, null);
    const few = layoutEdition(bundleOf(five.slice(0, 3), []), pageIn(1194), [], "appointments");
    assert.equal(only(few, "frontWithSide").side.story, null);
    const long = five.map((item, index) =>
      index < 4
        ? item
        : { ...item, article: { ...item.article, title: "Arbeitsunfähigkeitsbescheinigung wird digital" } },
    );
    const { side, rows } = only(layoutEdition(bundleOf(long, []), pageIn(1194), [], "appointments"), "frontWithSide");
    assert.equal(side.story, null);
    assert.equal(rows.flatMap(storiesIn).length, 5);
  });

  it("gives the news all four columns when the reader has nothing beside it", () => {
    const main = front(0, null)[1] as Row<"main">;
    assert.deepEqual([main.kind, main.story.key, main.picture === null], ["main", "1", false]);
  });

  it("sets a Section's main story without a picture in three columns when those after it leave a hole beside it in four", () => {
    const options = pageIn(1100);
    const mainOf = (stories: EditionItem[]): Row<"main"> => only(section(stories, options), "main");
    const tall = five.map((item, index) => ({
      ...item,
      article: {
        ...item.article,
        title: headlines[0] as string,
        standfirst: summary.repeat(3).trim(),
        imageUrl: index === 0 ? null : "https://pictures.example/a.jpg",
      },
    }));
    const main = mainOf(tall);
    assert.equal(main.columnWidth, (options.width - 2 * 22) / 3);
    assert.deepEqual([keysOf(main.beside), keysOf(main.under)], [[["2", "3"]], [["4"], ["5"]]]);
    assert.equal(mainOf(tall.slice(0, 1)).columnWidth, columnsIn(options).width);
  });

  it("speaks of a second page only for the parked pages that are on it", () => {
    const parkedOnPageTwo = (rows: LayoutRow[]): number | undefined => only(rows, "masthead").opening?.parkedCount;
    assert.deepEqual([front(4, null), front(5, null), front(2, null, 834)].map(parkedOnPageTwo), [0, 5, 2]);
  });

  it("has the weather alone across the page, and changes nothing else", () => {
    for (const parkedCount of [0, 2]) {
      const [masthead, day, ...rest] = front(parkedCount, "weather");
      assert.deepEqual(day, { kind: "yourDay", key: "yourDay" });
      assert.deepEqual([masthead, ...rest], front(parkedCount, null));
    }
  });

  it("keeps both under each other on a page of three columns", () => {
    const kinds = front(2, "appointments", 834).map(({ kind }) => kind);
    assert.deepEqual(kinds.slice(0, 3), ["masthead", "yourDay", "main"]);
    assert.equal(kinds.filter((kind) => kind === "parkedLink").length, 2);
  });
});

describe("the columns of a wide page", () => {
  /** How far apart the columns of a row end, by the same estimate that sets them. */
  function holeIn(row: LayoutRow, options: LayoutOptions): number {
    const space = {
      ...options,
      columnWidth: columnsIn(options).width,
      measureText: rememberingMeasure(),
      pictures: columnPictures,
    };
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
      "4 columns, 3 stories, all with pictures: 64",
      "3 columns, 4 stories, all with pictures: 126",
      "4 columns, 4 stories, all with pictures: 108",
      "4 columns, 4 stories, all with pictures: 95",
      "3 columns, 5 stories, all with pictures: 72",
      "4 columns, 5 stories, all with pictures: 132",
      "4 columns, 5 stories, all with pictures: 72",
      "3 columns, 6 stories, all with pictures: 72",
      "3 columns, 9 stories, all with pictures: 72",
      "4 columns, 9 stories, all with pictures: 78",
      "4 columns, 9 stories, all with pictures: 118",
      "3 columns, 11 stories, all with pictures: 72",
      "3 columns, 12 stories, all with pictures: 72",
      "4 columns, 12 stories, all with pictures: 64",
      "4 columns, 3 stories, none with pictures: 71",
      "3 columns, 4 stories, none with pictures: 103",
      "4 columns, 4 stories, none with pictures: 71",
      "3 columns, 5 stories, none with pictures: 125",
      "3 columns, 5 stories, none with pictures: 89",
      "3 columns, 6 stories, none with pictures: 75",
      "3 columns, 7 stories, none with pictures: 81",
      "4 columns, 8 stories, none with pictures: 71",
      "3 columns, 9 stories, none with pictures: 67",
      "3 columns, 12 stories, none with pictures: 75",
      "4 columns, 2 stories, some with pictures: 89",
      "3 columns, 3 stories, some with pictures: 150",
      "4 columns, 3 stories, some with pictures: 129",
      "3 columns, 5 stories, some with pictures: 88",
      "3 columns, 6 stories, some with pictures: 181",
      "3 columns, 7 stories, some with pictures: 133",
      "4 columns, 8 stories, some with pictures: 145",
      "4 columns, 8 stories, some with pictures: 204",
      "4 columns, 9 stories, some with pictures: 71",
      "3 columns, 10 stories, some with pictures: 67",
    ]);
  });
});
