import {
  columnHeight,
  type ColumnSpace,
  type ColumnStory,
  columnStory,
  filledTo,
  growthOf,
  headlineScale,
  heightOf,
  largestHole,
  pictureProportion,
  sentencesIn,
  spanOf,
  type StoryMeasures,
  type TextSpace,
  widthOf,
} from "./Columns.ts";
import type { PrintedStory } from "./Layout.ts";
import { findRows, type Height } from "./RowSearch.ts";

/**
 * One way to set a Front Page so that all its headlines are on the first screen. Only the first story of a column has
 * its picture.
 */
export type FrontWay = {
  /** How many of the stories after the main one may have their picture, best first. */
  mostPictures: number;
  /** Whether the main story has a lower picture and a short summary. */
  hasLowMain: boolean;
  /** Whether all its stories stand in one row, even where that leaves a hole. */
  inOneRow: boolean;
  /** Whether summaries are left out, but for those that make the columns end together. */
  isBrief: boolean;
};

/** The page of a wide window (docs/specs/019-one-wide-page.md): its columns, and the longest line of text on it. */
export type WideSpace = ColumnSpace & { longestLine: number; front: FrontWay | null };

/** A story that goes across several columns, with its words under its picture or beside it. */
export type AcrossStory = {
  story: PrintedStory;
  width: number;
  /** How wide its words are set: never wider than the longest line. */
  textWidth: number;
  picture: { width: number; height: number; wordsBeside: boolean } | null;
};

/**
 * A page's main story, with the next best stories in the columns beside it, and others under it: in columns, or one that
 * goes across like the main story itself.
 */
export type MainBlock = AcrossStory & {
  beside: ColumnStory[][];
  under: ColumnStory[][];
  acrossUnder: AcrossStory | null;
  columnWidth: number;
};

/** What stands under the main block: more columns, or a story across the page that no columns had room for. */
export type LaterBlock =
  { kind: "columns"; columns: ColumnStory[][]; columnWidth: number } | ({ kind: "across" } & AcrossStory);

/** The main story takes this many columns, or more when too few stories can stand beside it. Its picture never does. */
const mainSpan = 2;
/** How much lower and taller than 3:2 the main picture may be, to end with the columns beside it: from 16:9. */
const mainPicture = { lowest: 0.85, tallest: 1.3 };
/** The same where the headline under it has to come up: from 5:2. */
const lowMainPicture = { lowest: 0.6, tallest: 0.85 };

function mainPictureIn({ front }: WideSpace): typeof mainPicture {
  return front?.hasLowMain === true ? lowMainPicture : mainPicture;
}

/** Words stay under a picture this much wider than the longest line, as on the widest page of four columns. */
const widerThanLine = 1.1;

/** A story across so many columns. Its picture is never wider than `pictureSpan` of them. */
function acrossColumns(
  story: PrintedStory,
  span: number,
  pictureSpan: number,
  measures: StoryMeasures,
  space: WideSpace,
): AcrossStory {
  const width = widthOf(span, space);
  const pictured = story.imageUrl !== null;
  const wordsBeside = pictured && (span > pictureSpan || width > space.longestLine * widerThanLine);
  const proportion = pictureSpan === 1 ? pictureProportion.column : pictureProportion.wide;
  const pictureWidth = wordsBeside ? widthOf(Math.min(pictureSpan, span - 1), space) : width;
  const textWidth = Math.min(wordsBeside ? width - pictureWidth - space.columnGap : width, space.longestLine);
  return {
    story: {
      ...story,
      headlineScale: headlineScale(
        space.measureText(story.headline, measures.headline),
        measures.headline,
        space.fontScale,
        textWidth,
      ),
    },
    width,
    textWidth,
    picture: pictured ? { width: pictureWidth, height: Math.round(pictureWidth / proportion), wordsBeside } : null,
  };
}

function laterAcross(story: PrintedStory, span: number, space: WideSpace): AcrossStory {
  const { across: measures } = space.measures;
  const across = acrossColumns(story, span, 1, measures, space);
  const standfirst = sentencesIn(story.standfirst, across.textWidth, measures, space);
  return { ...across, story: { ...across.story, standfirst } };
}

/** How tall a story across columns is, with a picture so many times its usual height. */
export function heightAcross(across: AcrossStory, times: number, measures: StoryMeasures, space: TextSpace): number {
  const { story, picture, textWidth } = across;
  const pictureHeight = (picture?.height ?? 0) * times;
  return picture?.wordsBeside === true
    ? Math.max(pictureHeight + 2 * measures.padding, heightOf(story, 0, textWidth, measures, space))
    : heightOf(story, pictureHeight, textWidth, measures, space);
}

/** The main story with its picture as much lower or taller as makes it end there, as far as a picture may be. */
function mainEndingAt(end: number, main: AcrossStory, measures: StoryMeasures, space: WideSpace): AcrossStory {
  const { picture } = main;
  if (picture === null) {
    return main;
  }
  const room = picture.wordsBeside
    ? end - 2 * measures.padding
    : picture.height + end - heightAcross(main, 1, measures, space);
  const { lowest, tallest } = mainPictureIn(space);
  const height = Math.min(Math.max(room, picture.height * lowest), picture.height * tallest);
  return { ...main, picture: { ...picture, height: Math.round(height) } };
}

/** How far down its place a story's headline ends. */
function headlineEnd(
  story: PrintedStory,
  picture: number,
  width: number,
  measures: StoryMeasures,
  space: TextSpace,
): number {
  return heightOf({ ...story, standfirst: null, source: "" }, picture, width, measures, space) - measures.padding;
}

function headlineEndAcross(
  { story, picture, textWidth }: AcrossStory,
  measures: StoryMeasures,
  space: TextSpace,
): number {
  return headlineEnd(story, picture?.wordsBeside === false ? picture.height : 0, textWidth, measures, space);
}

/** How far down a page its lowest headline ends, and how far apart the columns of one of its rows end. */
export type Fit = { headline: number; hole: number };

/** How well a main story and those after it fit, from the same estimates that set them. */
export function fitOf(
  { main, later }: { main: MainBlock; later: LaterBlock[] },
  measures: StoryMeasures,
  space: TextSpace & Pick<ColumnSpace, "columnWidth" | "measures">,
): Fit {
  const { column, across } = space.measures;
  type Ending = { headlines: number[]; end: number };
  const columnFrom = (top: number, stories: ColumnStory[]): Ending => ({
    headlines: stories.map(
      (story, index) =>
        top +
        columnHeight(stories.slice(0, index), space) +
        headlineEnd(story, story.pictureHeight ?? 0, space.columnWidth, column, space),
    ),
    end: top + columnHeight(stories, space),
  });
  const acrossFrom = (top: number, story: AcrossStory, type: StoryMeasures): Ending => ({
    headlines: [top + headlineEndAcross(story, type, space)],
    end: top + heightAcross(story, 1, type, space),
  });
  const { beside, under, acrossUnder } = main;
  const lead = acrossFrom(0, main, measures);
  const underLead =
    acrossUnder === null
      ? under.map((stories) => columnFrom(lead.end, stories))
      : [acrossFrom(lead.end, acrossUnder, across)];
  const besideLead = beside.map((stories) => columnFrom(0, stories));
  const rows = [[...(underLead.length === 0 ? [lead] : underLead), ...besideLead]];
  const headlines = [...lead.headlines];
  const bottomOf = (row: Ending[]): number => Math.max(...row.map(({ end }) => end));
  for (const block of later) {
    const top = bottomOf(rows.at(-1) as Ending[]);
    rows.push(
      block.kind === "across"
        ? [acrossFrom(top, block, across)]
        : block.columns.map((stories) => columnFrom(top, stories)),
    );
  }
  return {
    headline: Math.max(...headlines, ...rows.flat().flatMap((ending) => ending.headlines)),
    hole: Math.max(...rows.map((row) => bottomOf(row) - Math.min(...row.map(({ end }) => end)))),
  };
}

/** Works out the page of a wide window for a main story and those that follow it, best first. */
export function wideBlocks(
  main: PrintedStory,
  later: PrintedStory[],
  measures: StoryMeasures,
  space: WideSpace,
): { main: MainBlock; later: LaterBlock[] } {
  const { front } = space;
  const mostPictures = front?.mostPictures ?? Infinity;
  const placed = later.map((story, index) => {
    const { pictureHeight, standfirst, ...rest } = columnStory(story, space);
    return {
      ...rest,
      standfirst: front?.isBrief === true ? null : standfirst,
      pictureHeight: index < mostPictures ? pictureHeight : null,
    };
  });
  const lower = front === null ? placed : placed.map((story) => ({ ...story, pictureHeight: null }));
  const { lowest, tallest } = mainPictureIn(space);
  const heightsOf = (stories: ColumnStory[]): Height[] =>
    stories.map((story) => ({ least: columnHeight([story], space), ...growthOf(story, space) }));
  const mainWays = Array.from({ length: space.columns - mainSpan + 1 }, (_, index) => {
    const across = acrossColumns(main, mainSpan + index, mainSpan, measures, space);
    const least = heightAcross(across, lowest, measures, space);
    const picture = heightAcross(across, tallest, measures, space) - least;
    const height = { least, summaries: [], picture };
    return { span: mainSpan + index, across, height };
  });
  const acrossTwo = later.map((story) => laterAcross(story, mainSpan, space));
  const rows = findRows({
    columns: space.columns,
    main: mainWays,
    later: heightsOf(placed),
    lower: heightsOf(lower),
    acrossTwo: acrossTwo.map((story) => ({
      least: heightAcross(story, 1, space.measures.across, space),
      summaries: [],
      picture: 0,
    })),
    tooWide: later.map((story) => spanOf(story, space) > 1),
    largestHole: largestHole(space),
    inOneRow: front?.inOneRow === true,
  });
  const storiesIn = (columns: number[][]): ColumnStory[][] =>
    columns.map((column) => column.map((index, place) => (place === 0 ? placed : lower)[index] as ColumnStory));
  const { across } = mainWays[rows.main.span - mainSpan] as (typeof mainWays)[number];
  const beside = storiesIn(rows.main.columns.slice(0, rows.main.besideCount));
  const under = storiesIn(rows.main.columns.slice(rows.main.besideCount));
  const acrossUnder = rows.main.acrossUnder === null ? null : (acrossTwo[rows.main.acrossUnder] as AcrossStory);
  return {
    main: mainBlock({ ...across, beside, under, acrossUnder, columnWidth: space.columnWidth }, measures, space),
    later: rows.later.map(({ columns }, index) => {
      if (columns.length > 0) {
        return { kind: "columns", ...endingTogether(storiesIn(columns), space) };
      }
      const before = rows.later.slice(0, index).reduce((sum, { count }) => sum + count, rows.main.count);
      return { kind: "across", ...laterAcross(later[before] as PrintedStory, space.columns, space) };
    }),
  };
}

function heightOfTallest(columns: ColumnStory[][], space: WideSpace): number {
  return Math.max(0, ...columns.map((column) => columnHeight(column, space)));
}

function endingTogether(columns: ColumnStory[][], space: WideSpace): { columns: ColumnStory[][]; columnWidth: number } {
  const end = heightOfTallest(columns, space);
  return { columns: columns.map((column) => filledTo(end, column, space)), columnWidth: space.columnWidth };
}

/** The main story and those around it, made to end together: with its picture in its usual shape if they can. */
function mainBlock(block: MainBlock, measures: StoryMeasures, space: WideSpace): MainBlock {
  const { beside, under, acrossUnder } = block;
  const heightWith = (times: number): number => heightAcross(block, times, measures, space);
  const heightUnder = (columns: ColumnStory[][]): number =>
    acrossUnder === null ? heightOfTallest(columns, space) : heightAcross(acrossUnder, 1, space.measures.across, space);
  const { lowest, tallest } = mainPictureIn(space);
  const usual = heightWith(Math.min(1, tallest));
  const end = Math.max(
    heightWith(lowest) + heightUnder(under),
    heightOfTallest(beside, space),
    Math.min(
      usual + heightUnder(under),
      ...beside.map((column) => columnHeight(filledTo(Infinity, column, space), space)),
    ),
  );
  const roomUnder = end - Math.min(usual, end - heightUnder(under));
  const filledUnder = under.map((column) => filledTo(roomUnder, column, space));
  return {
    ...block,
    ...mainEndingAt(end - heightUnder(filledUnder), block, measures, space),
    beside: beside.map((column) => filledTo(end, column, space)),
    under: filledUnder,
  };
}
