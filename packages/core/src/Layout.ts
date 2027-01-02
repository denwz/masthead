import { dayOfYear, type MoonDay, moonOn, type YearDay } from "./Almanac.ts";
import { type EditionBundle, paperDay } from "./Bundle.ts";
import {
  columnPictures,
  type ColumnSpace,
  type ColumnStory,
  columnStory,
  columnsThatFit,
  headlineScale,
  type HeadlineSize,
  inColumns,
  mostColumns,
  sentencesIn,
  spanOf,
  type StoryBlock,
  type StoryMeasures,
  widthOf,
} from "./Columns.ts";
import { readsFromRight } from "./Direction.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { type ParkedLink, parkedSection } from "./Parked.ts";
import { wholeSentences } from "./Sentences.ts";
import { isUsableStandfirst } from "./Text.ts";
import { rememberingMeasure } from "./TextFit.ts";
import {
  type AcrossStory,
  type Fit,
  fitOf,
  type FrontWay,
  type MainBlock,
  wideBlocks,
  type WideSpace,
} from "./WidePage.ts";

/** How a story is printed, from what it has: an image, a usable standfirst, or neither. */
export type StoryTemplate = "picture" | "text" | "brief";

/**
 * A story as the screen prints it. Its standfirst is all that is printed of it, in whole sentences: null when it isn't
 * worth printing or its first sentence is too long for its place.
 */
export type PrintedStory = {
  key: string;
  template: StoryTemplate;
  headline: string;
  /** The share of its size a headline is set at: under 1 only when a very long word would not fit whole. */
  headlineScale: number;
  standfirst: string | null;
  /** Its Section's name, on the Front Page only. */
  section: string | null;
  source: string;
  imageUrl: string | null;
  url: string;
  reading: Reading;
};

/** How a story's own words are read (docs/specs/017-add-your-own-sources.md, item 5). */
export type Reading = {
  /** The language of a source the reader added, for VoiceOver's voice; null for ours, which are in English. */
  language: string | null;
  fromRight: boolean;
};

export type IndexedSection = {
  sectionId: string;
  name: string;
  page: number;
  /** How many stories it holds, or pages in the reader's Parked. */
  storyCount: number;
};

/** What the paper holds today, and what the sentence about it needs. */
export type Opening = {
  cutoff: number;
  timezone: string;
  storyCount: number;
  minutes: number;
  /** How many pages the reader parked are on page two (docs/specs/021-your-whole-morning.md, step 1). */
  parkedCount: number;
};

/** What stands in the reader's day. With "appointments" the weather may stand above them. */
export type YourDayHolds = "appointments" | "weather";

type DailyCorner = { moon: MoonDay; yearDay: YearDay };

/**
 * What is the reader's own beside the Front Page: their day, and the pages they parked. Under a day alone stands the
 * last story of the Front Page, so that the column isn't left empty.
 */
export type SideColumn = { width: number; hasYourDay: boolean; parked: ParkedLink[]; story: ColumnStory | null };

/** Dates are the bundle's "YYYY-MM-DD" and times epoch milliseconds: the app writes the words. */
export type LayoutRow =
  | {
      kind: "masthead";
      key: "masthead";
      paperName: string;
      date: string;
      timezone: string;
      pageCount: number | null;
      /** On a wide page only: what the paper holds, in the row of the date. */
      opening?: Opening;
    }
  /** Says what the paper holds, right under the masthead. */
  | ({ kind: "opening"; key: "opening" } & Opening)
  /** The weather and the reader's appointments, which the app asks for as it prints them (spec 021, steps 2 and 4). */
  | { kind: "yourDay"; key: "yourDay" }
  | { kind: "lead"; key: string; story: PrintedStory }
  /** Stories side by side, below the main one of the Front Page or of a Section. */
  | ({ kind: "columns"; key: string } & StoryBlock)
  /** On a wide page, the main story of the Front Page or of a Section with the columns beside and under it. */
  | ({ kind: "main"; key: string; page: "front" | "section" } & MainBlock)
  /** On a wide page, a later story that no columns had room for. */
  | ({ kind: "across"; key: string } & AcrossStory)
  /** On a page of four columns, the Front Page's stories with the reader's own column beside them. */
  | { kind: "frontWithSide"; key: "front"; rows: WideRow[]; width: number; side: SideColumn }
  /** The moon and the day of the year, at the foot of the Front Page. */
  | ({ kind: "dailyCorner"; key: "corner" } & DailyCorner)
  | { kind: "sectionIndex"; key: "index"; sections: IndexedSection[] }
  /** On a wide page, those two side by side. */
  | ({ kind: "foot"; key: "foot"; sections: IndexedSection[] } & DailyCorner)
  | { kind: "sectionHead"; key: string; sectionId: string; name: string; page: number; pageCount: number }
  | { kind: "sectionLead"; key: string; story: PrintedStory }
  /** A page the reader parked, under the head of its own Section. */
  | { kind: "parkedLink"; key: string; link: ParkedLink }
  /**
   * A later story in a single column, or one the columns had no room for, with its small picture beside the text or,
   * at large text, above it.
   */
  | { kind: "story"; key: string; story: PrintedStory; beside: boolean }
  /** In one column, a long Section's last stories as headlines. */
  | { kind: "briefs"; key: string; stories: PrintedStory[] }
  /** The names of the Sections that got no story today, on their own page or on the Front Page. */
  | { kind: "nothingToday"; key: "nothing"; sections: string[] }
  | { kind: "quietEdition"; key: "quiet"; parkedCount: number }
  /** A piece of the back page (docs/specs/023-the-back-page.md): a game, or the fact of the day. */
  | { kind: "crossword"; key: "crossword" }
  | { kind: "sudoku"; key: "sudoku" }
  | { kind: "codeword"; key: "codeword" }
  | { kind: "didYouKnow"; key: "didYouKnow" }
  | {
      kind: "end";
      key: "end";
      paperName: string;
      date: string;
      timezone: string;
      nextDelivery: number;
      storyCount: number;
      sourceCount: number;
      pageCount: number;
    };

/** The rows a wide page sets its stories in. */
export type WideRow = Extract<LayoutRow, { kind: "main" | "columns" | "across" }>;

export type LayoutOptions = {
  /** The paper's width between its margins, in points. The number of columns follows from it and the text size. */
  width: number;
  columnGap: number;
  /** The reader's text size, as a multiple of the default. */
  fontScale: number;
  /** In one column: the room a small picture takes beside a story, and the text size from which it stands above it. */
  smallPicture: { width: number; aboveFrom: number };
  /** A story across the page in one column is set like one across several. */
  measures: ColumnSpace["measures"] & { lead: HeadlineSize; sectionLead: HeadlineSize; brief: HeadlineSize };
  /** Only for a window wide enough for the wide page (docs/specs/019-one-wide-page.md). */
  wide?: {
    /** The longest line of text, in points. */
    longestLine: number;
    /** The main story of the Front Page and of a Section, with the text under its headline. */
    main: { front: StoryMeasures; section: StoryMeasures };
  };
};

type PageOptions = LayoutOptions & Pick<ColumnSpace, "measureText">;

/** A Section this long ends in brief: its last stories are headlines, after the first four, and four at most. */
const inBrief = { fromStories: 6, afterStories: 4, atMost: 4 };

/** So many parked pages stand beside the Front Page; more would make that column longer than the news, and get a page. */
const mostParkedBeside = { alone: 4, withYourDay: 3 };

/** On a Front Page this wide the pictures in columns are low, so that every headline is on the first screen. */
const lowPictures = { proportion: 16 / 9, tallest: 1 };
/**
 * The ways to set it, the liveliest first. The first that has every headline on the first screen is taken. Summaries go
 * only to keep the last picture beside the main story's, or where no picture is left.
 */
const frontWays: FrontWay[] = [
  { mostPictures: Infinity, isBrief: false },
  { mostPictures: 2, isBrief: false },
  { mostPictures: 1, isBrief: false },
  { mostPictures: 1, isBrief: true },
  { mostPictures: 0, isBrief: false },
  { mostPictures: 0, isBrief: true },
].flatMap((way) =>
  [false, true].flatMap((hasLowMain) => [false, true].map((inOneRow) => ({ ...way, hasLowMain, inOneRow }))),
);
/** Columns that end further apart than this, in points, leave a hole on the page. */
const largestFrontHole = 120;
/** So many points don't matter when no setting has every headline on the first screen. */
const nearly = 8;
/** So many stories stay beside the main one before the last of them goes under the reader's day. */
const fewestBesideMain = 2;

/** An unhurried reader. */
const wordsPerMinute = 200;

function templateOf(item: EditionItem): StoryTemplate {
  if (item.article.imageUrl !== null) {
    return "picture";
  }
  return isUsableStandfirst(item.article) ? "text" : "brief";
}

export function readingOf({ paper }: EditionBundle, { sourceId, title }: Pick<Article, "sourceId" | "title">): Reading {
  const source = paper.rules?.sources.find((candidate) => candidate.sourceId === sourceId);
  return { language: source?.feed?.language ?? null, fromRight: readsFromRight(title) };
}

function printed(item: EditionItem, bundle: EditionBundle): PrintedStory {
  const { article } = item;
  return {
    key: item.storyKey,
    template: templateOf(item),
    headline: article.title,
    headlineScale: 1,
    standfirst: isUsableStandfirst(article) ? wholeSentences(article.standfirst as string, () => true) : null,
    section: null,
    source: bundle.sources[article.sourceId] as string,
    imageUrl: article.imageUrl,
    url: article.canonicalUrl,
    reading: readingOf(bundle, article),
  };
}

function sectionOf(item: EditionItem): string | null {
  for (const reason of item.reasons) {
    if (reason.kind === "section") {
      return reason.sectionId;
    }
  }
  return null;
}

/** A headline that goes across the page, set smaller only when it has a word wider than the page. */
function acrossPage(story: PrintedStory, headline: HeadlineSize, options: PageOptions): PrintedStory {
  const { width, fontScale, measureText } = options;
  return { ...story, headlineScale: headlineScale(measureText(story.headline, headline), headline, fontScale, width) };
}

/** Later stories in one column, each with its small picture beside the text, or above it when that needs the width. */
function oneByOne(stories: PrintedStory[], options: PageOptions): LayoutRow[] {
  const { width, fontScale, smallPicture, measures, measureText } = options;
  const { headline } = measures.across;
  const largeText = fontScale >= smallPicture.aboveFrom;
  return stories.map((story) => {
    const besideWidth = width - smallPicture.width;
    const beside =
      !largeText && headlineScale(measureText(story.headline, headline), headline, fontScale, besideWidth) === 1;
    const textWidth = beside && story.imageUrl !== null ? besideWidth : width;
    const standfirst = largeText
      ? story.standfirst
      : sentencesIn(story.standfirst, textWidth, measures.across, options);
    return {
      kind: "story",
      key: `story:${story.key}`,
      story: { ...acrossPage(story, headline, options), standfirst },
      beside,
    };
  });
}

/**
 * Later stories in columns. One that gets a row of its own is printed large only as the first of them: further down it
 * keeps its small picture, so that it doesn't outshine the better stories above it.
 */
function columnRows(key: string, stories: PrintedStory[], space: ColumnSpace, options: PageOptions): LayoutRow[] {
  return inColumns(stories, space).flatMap((block, index): LayoutRow[] =>
    index > 0 && block.across !== null && block.columns.length === 0
      ? oneByOne([block.across.story], options)
      : [{ kind: "columns", key: `${key}:${index}`, ...block }],
  );
}

function columnSpace(columns: number, options: PageOptions): ColumnSpace {
  const { width, columnGap, fontScale, measures, measureText } = options;
  const columnWidth = (width - (columns - 1) * columnGap) / columns;
  return { columns, columnWidth, columnGap, fontScale, measures, measureText, pictures: columnPictures };
}

/** Whether the wide page is set, which takes two columns or more. */
function isWide(space: ColumnSpace, { wide }: PageOptions): boolean {
  return wide !== undefined && space.columns > 1;
}

/** Two lines of the main story's summary, or three when its first sentence needs them, or none. */
function shortSummary(
  { standfirst }: PrintedStory,
  { longestLine, main }: NonNullable<LayoutOptions["wide"]>,
  space: ColumnSpace,
): string | null {
  const textWidth = Math.min(widthOf(2, space), longestLine);
  const summaryIn = (lines: number): string | null => sentencesIn(standfirst, textWidth, main.front, space, lines);
  return summaryIn(2) ?? summaryIn(3);
}

/**
 * The Front Page with the reader's own column beside it. Its main story is all words there, and few under its headline:
 * with a picture or a long summary, the headlines under it would leave the first screen.
 */
function besideOwnColumn(
  [lead, ...secondaries]: [PrintedStory, ...PrintedStory[]],
  own: Pick<SideColumn, "hasYourDay" | "parked">,
  wide: NonNullable<LayoutOptions["wide"]>,
  space: ColumnSpace,
  options: PageOptions,
): LayoutRow {
  const newsSpace = { ...space, columns: space.columns - 1 };
  const standfirst = shortSummary(lead, wide, space);
  const words: PrintedStory = { ...lead, imageUrl: null, standfirst, template: standfirst === null ? "brief" : "text" };
  const worst = own.parked.length === 0 && secondaries.length > fewestBesideMain ? secondaries.at(-1) : undefined;
  // A headline with a word wider than the column stays in the news, where it can go across.
  const last = worst !== undefined && spanOf(worst, space) === 1 ? worst : undefined;
  const news = last === undefined ? secondaries : secondaries.slice(0, -1);
  const rows = wideRows("front", [words, ...news], newsSpace, options) as WideRow[];
  const width = widthOf(newsSpace.columns, space);
  const story = last === undefined ? null : columnStory(last, { ...space, pictures: lowPictures });
  return { kind: "frontWithSide", key: "front", rows, width, side: { width: space.columnWidth, ...own, story } };
}

type Blocks = ReturnType<typeof wideBlocks> & { space: WideSpace };

/**
 * A main story without a picture has nothing to put beside its words: where too few stories follow to fill four columns
 * around it, they are set in three.
 */
function blocksIn(
  main: PrintedStory,
  later: PrintedStory[],
  measures: StoryMeasures,
  space: WideSpace,
  options: PageOptions,
): Blocks {
  const inFour = { ...wideBlocks(main, later, measures, space), space };
  if (space.columns < mostColumns || main.imageUrl !== null || inFour.main.beside.length > 0) {
    return inFour;
  }
  const { columns, columnWidth } = columnSpace(mostColumns - 1, options);
  const three = { ...space, columns, columnWidth };
  const inThree = { ...wideBlocks(main, later, measures, three), space: three };
  return inThree.main.beside.length > 0 ? inThree : inFour;
}

/**
 * How much of the first screen is left for the Front Page under the nameplate, in points: about half the paper's width
 * on an 11-inch iPad on its side, less on an iPad mini, and as much as a computer's screen of 900 points has.
 */
function firstScreen(width: number): number {
  return Math.min(width * (width < 1100 ? 0.45 : 0.495), 656);
}

/**
 * The Front Page set in the liveliest way that has all its headlines on the first screen and leaves no hole. Where none
 * does both, the headlines count first; and where they can't all be there, the setting that comes nearest is taken.
 */
function firstScreenBlocks(
  main: PrintedStory,
  later: PrintedStory[],
  wide: NonNullable<LayoutOptions["wide"]>,
  space: ColumnSpace,
  options: PageOptions,
): Blocks {
  const measures = wide.main.front;
  const room = firstScreen(options.width);
  const tried: { blocks: Blocks; fit: Fit }[] = [];
  for (const front of frontWays) {
    const set = { ...space, pictures: lowPictures, longestLine: wide.longestLine, front };
    const lead = front.hasLowMain ? { ...main, standfirst: shortSummary(main, wide, space) } : main;
    const blocks = blocksIn(lead, later, measures, set, options);
    const fit = fitOf(blocks, measures, blocks.space);
    if (fit.headline <= room && fit.hole <= largestFrontHole) {
      return blocks;
    }
    tried.push({ blocks, fit });
  }
  const fitting = tried.filter(({ fit }) => fit.headline <= room);
  const smallest = Math.min(...fitting.map(({ fit }) => fit.hole));
  const highest = Math.min(...tried.map(({ fit }) => fit.headline)) + nearly;
  const best = fitting.find(({ fit }) => fit.hole === smallest) ?? tried.find(({ fit }) => fit.headline <= highest);
  return (best as { blocks: Blocks }).blocks;
}

/** A main story and those after it on a wide page, or null on any other. */
function wideRows(
  page: "front" | "section",
  [main, ...later]: [PrintedStory, ...PrintedStory[]],
  space: ColumnSpace,
  options: PageOptions,
): WideRow[] | null {
  const { wide, width } = options;
  if (wide === undefined || space.columns === 1) {
    return null;
  }
  const blocks =
    page === "front" && columnsThatFit(width, space.columnGap, space.fontScale) === mostColumns
      ? firstScreenBlocks(main, later, wide, space, options)
      : blocksIn(main, later, wide.main[page], { ...space, longestLine: wide.longestLine, front: null }, options);
  return [
    { kind: "main", key: `${page === "front" ? "lead" : "story"}:${main.key}`, page, ...blocks.main },
    ...blocks.later.map((block): WideRow => {
      if (block.kind === "across") {
        return { key: `story:${block.story.key}`, ...block };
      }
      return { key: `columns:${block.columns[0]?.[0]?.key}`, across: null, ...block };
    }),
  ];
}

/** The Front Page's stories in rank order: the main one, then the others in columns or, in one column, a list. */
function frontRows(stories: [PrintedStory, ...PrintedStory[]], space: ColumnSpace, options: PageOptions): LayoutRow[] {
  const [lead, ...secondaries] = stories;
  return (
    wideRows("front", stories, space, options) ?? [
      { kind: "lead", key: `lead:${lead.key}`, story: acrossPage(lead, options.measures.lead, options) },
      ...(space.columns > 1 ? columnRows("front", secondaries, space, options) : oneByOne(secondaries, options)),
    ]
  );
}

/** A Section's stories in rank order: the main one, then the others in columns or, in one column, a list. */
function sectionRows(
  sectionId: string,
  stories: [PrintedStory, ...PrintedStory[]],
  space: ColumnSpace,
  options: PageOptions,
): LayoutRow[] {
  const [main, ...later] = stories;
  const wide = wideRows("section", stories, space, options);
  if (wide !== null) {
    return wide;
  }
  const lead: LayoutRow = {
    kind: "sectionLead",
    key: `story:${main.key}`,
    story: acrossPage(main, options.measures.sectionLead, options),
  };
  if (space.columns > 1) {
    return [lead, ...columnRows(`columns:${sectionId}`, later, space, options)];
  }
  const briefCount =
    stories.length < inBrief.fromStories ? 0 : Math.min(stories.length - inBrief.afterStories, inBrief.atMost);
  const rows = [lead, ...oneByOne(later.slice(0, later.length - briefCount), options)];
  if (briefCount > 0) {
    rows.push({
      kind: "briefs",
      key: `briefs:${sectionId}`,
      stories: later
        .slice(-briefCount)
        .map((story) => ({ ...acrossPage(story, options.measures.brief, options), standfirst: null })),
    });
  }
  return rows;
}

/** Every story a row prints, in the order it is read. */
export function storiesIn(row: LayoutRow): PrintedStory[] {
  switch (row.kind) {
    case "lead":
    case "sectionLead":
    case "story":
    case "across":
      return [row.story];
    case "main":
      return [
        row.story,
        ...row.beside.flat(),
        ...(row.acrossUnder === null ? [] : [row.acrossUnder.story]),
        ...row.under.flat(),
      ];
    case "columns":
      return [...(row.across === null ? [] : [row.across.story]), ...row.columns.flat()];
    case "briefs":
      return row.stories;
    case "frontWithSide":
      return [...row.rows.flatMap(storiesIn), ...(row.side.story === null ? [] : [row.side.story])];
    default:
      return [];
  }
}

function wordCount(text: string): number {
  return text.split(/\s+/).length;
}

/** How long it takes to read every headline and summary the paper prints, in whole minutes. */
function minutesToLookThrough(stories: PrintedStory[]): number {
  const words = stories
    .flatMap(({ headline, standfirst }) => (standfirst === null ? [headline] : [headline, standfirst]))
    .reduce((sum, text) => sum + wordCount(text), 0);
  return Math.max(1, Math.round(words / wordsPerMinute));
}

/**
 * Turns an Edition into the rows the screen draws, from the masthead to the end. The same bundle and
 * options always give the same rows, so a printed Edition never reshuffles. `parked` are the pages the reader parked
 * for this paper: they are on the page after the Front Page. With `yourDay` there is a place for the reader's day. In
 * four columns the appointments and the parked pages stand beside the Front Page instead
 * (docs/specs/026-the-morning-broadsheet.md, item 3). The weather alone is one line, too little for a column.
 */
export function layoutEdition(
  bundle: EditionBundle,
  layout: LayoutOptions,
  parked: readonly ParkedLink[] = [],
  yourDay: YourDayHolds | null = null,
): LayoutRow[] {
  const options: PageOptions = { ...layout, measureText: rememberingMeasure() };
  const { edition, paper } = bundle;
  const day = paperDay(bundle);
  const itemsBySection = new Map(edition.sections.map((section) => [section.sectionId, section.items]));
  const paged = paper.sections
    .map((section) => ({ ...section, items: itemsBySection.get(section.id) ?? [] }))
    .filter(({ items }) => items.length > 0);

  const hasAppointments = yourDay === "appointments";
  const columns = columnsThatFit(options.width, options.columnGap, options.fontScale);
  const space = columnSpace(columns, options);
  const withRoomBeside = columns === mostColumns && edition.frontPage.length > 0 ? options.wide : undefined;
  const parkedBeside =
    withRoomBeside !== undefined && parked.length <= mostParkedBeside[hasAppointments ? "withYourDay" : "alone"]
      ? [...parked]
      : [];
  const hasParkedPage = parked.length > parkedBeside.length;
  const besideNews = hasAppointments || parkedBeside.length > 0 ? withRoomBeside : undefined;

  const firstSectionPage = hasParkedPage ? 3 : 2;
  const pageCount = firstSectionPage - 1 + paged.length;
  const allItems = [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
  const sourceCount = new Set(allItems.map((item) => item.article.sourceId)).size;
  const masthead: Extract<LayoutRow, { kind: "masthead" }> = {
    kind: "masthead",
    key: "masthead",
    paperName: paper.name,
    date: day,
    timezone: paper.timezone,
    pageCount: pageCount === 1 ? null : pageCount,
  };
  const end: LayoutRow = {
    kind: "end",
    key: "end",
    paperName: paper.name,
    date: day,
    timezone: paper.timezone,
    nextDelivery: edition.nextDelivery,
    storyCount: edition.storyCount,
    sourceCount,
    pageCount,
  };
  const parkedPage = { sectionId: parkedSection.id, name: parkedSection.name, page: 2 };
  const parkedRows: LayoutRow[] = !hasParkedPage
    ? []
    : [
        { kind: "sectionHead", key: `head:${parkedSection.id}`, ...parkedPage, pageCount },
        ...parked.map((link): LayoutRow => ({ kind: "parkedLink", key: `parked:${link.url}`, link })),
      ];
  const isDayBeside = hasAppointments && besideNews !== undefined;
  const ownDay: LayoutRow[] = yourDay === null || isDayBeside ? [] : [{ kind: "yourDay", key: "yourDay" }];
  if (edition.storyCount === 0) {
    return [
      masthead,
      ...ownDay,
      { kind: "quietEdition", key: "quiet", parkedCount: parked.length },
      ...parkedRows,
      end,
    ];
  }

  const names = new Map(paper.sections.map((section) => [section.id, section.name]));
  const frontPageSections = edition.frontPage.map(sectionOf);
  const [lead, ...secondaries] = edition.frontPage.map((item, position) => ({
    ...printed(item, bundle),
    section: names.get(frontPageSections[position] ?? "") ?? null,
  }));

  const rows: LayoutRow[] = [masthead];
  if (lead !== undefined) {
    rows.push(
      ...(besideNews === undefined
        ? frontRows([lead, ...secondaries], space, options)
        : [
            besideOwnColumn(
              [lead, ...secondaries],
              { hasYourDay: hasAppointments, parked: parkedBeside },
              besideNews,
              space,
              options,
            ),
          ]),
    );
  }

  const corner: DailyCorner = { moon: moonOn(day, paper.timezone), yearDay: dayOfYear(day) };
  const sections = paged.map(({ id, name, items }, position) => ({
    sectionId: id,
    name,
    page: firstSectionPage + position,
    items,
  }));
  const indexed = [
    ...(hasParkedPage ? [{ ...parkedPage, storyCount: parked.length }] : []),
    ...sections.map(({ items, ...section }) => ({ ...section, storyCount: items.length })),
  ];
  if (indexed.length > 0 && isWide(space, options)) {
    rows.push({ kind: "foot", key: "foot", sections: indexed, ...corner });
  } else {
    rows.push({ kind: "dailyCorner", key: "corner", ...corner });
    if (indexed.length > 0) {
      rows.push({ kind: "sectionIndex", key: "index", sections: indexed });
    }
  }
  rows.push(...parkedRows);
  for (const { items, ...section } of sections) {
    const stories = items.map((item) => printed(item, bundle)) as [PrintedStory, ...PrintedStory[]];
    rows.push({ kind: "sectionHead", key: `head:${section.sectionId}`, ...section, pageCount });
    rows.push(...sectionRows(section.sectionId, stories, space, options));
  }

  const gotNothing = paper.sections.filter(
    ({ id }) => !paged.some((section) => section.id === id) && !frontPageSections.includes(id),
  );
  if (gotNothing.length > 0) {
    rows.push({ kind: "nothingToday", key: "nothing", sections: gotNothing.map((section) => section.name) });
  }
  rows.push(end);
  const opening: Opening = {
    cutoff: edition.cutoff,
    timezone: paper.timezone,
    storyCount: edition.storyCount,
    minutes: minutesToLookThrough(rows.flatMap(storiesIn)),
    parkedCount: hasParkedPage ? parked.length : 0,
  };
  return options.wide !== undefined
    ? rows.toSpliced(0, 1, { ...masthead, opening }, ...ownDay)
    : rows.toSpliced(1, 0, { kind: "opening", key: "opening", ...opening }, ...ownDay);
}

/** What can stand at the end of the paper, before the colophon. */
export type BackPagePiece = "crossword" | "sudoku" | "codeword" | "didYouKnow";

/** The paper's rows with these pieces of the back page after the last story, before the end. */
export function withBackPage(rows: readonly LayoutRow[], pieces: readonly BackPagePiece[]): LayoutRow[] {
  return rows.toSpliced(-1, 0, ...pieces.map((kind) => ({ kind, key: kind }) as LayoutRow));
}
