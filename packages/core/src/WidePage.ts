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

/** The page of a wide window (docs/specs/019-one-wide-page.md): its columns, and the longest line of text on it. */
export type WideSpace = ColumnSpace & {
  longestLine: number;
  /** Only the first story of a column has its picture, so that the headline under it is on the first screen. */
  picturesFirst: boolean;
};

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
  const height = Math.min(Math.max(room, picture.height * mainPicture.lowest), picture.height * mainPicture.tallest);
  return { ...main, picture: { ...picture, height: Math.round(height) } };
}

/** Works out the page of a wide window for a main story and those that follow it, best first. */
export function wideBlocks(
  main: PrintedStory,
  later: PrintedStory[],
  measures: StoryMeasures,
  space: WideSpace,
): { main: MainBlock; later: LaterBlock[] } {
  const placed = later.map((story) => columnStory(story, space));
  const lower = space.picturesFirst ? placed.map((story) => ({ ...story, pictureHeight: null })) : placed;
  const heightsOf = (stories: ColumnStory[]): Height[] =>
    stories.map((story) => ({ least: columnHeight([story], space), ...growthOf(story, space) }));
  const mainWays = Array.from({ length: space.columns - mainSpan + 1 }, (_, index) => {
    const across = acrossColumns(main, mainSpan + index, mainSpan, measures, space);
    const least = heightAcross(across, mainPicture.lowest, measures, space);
    const picture = heightAcross(across, mainPicture.tallest, measures, space) - least;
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
  const end = Math.max(
    heightWith(mainPicture.lowest) + heightUnder(under),
    heightOfTallest(beside, space),
    Math.min(
      heightWith(1) + heightUnder(under),
      ...beside.map((column) => columnHeight(filledTo(Infinity, column, space), space)),
    ),
  );
  const roomUnder = end - Math.min(heightWith(1), end - heightUnder(under));
  const filledUnder = under.map((column) => filledTo(roomUnder, column, space));
  return {
    ...block,
    ...mainEndingAt(end - heightUnder(filledUnder), block, measures, space),
    beside: beside.map((column) => filledTo(end, column, space)),
    under: filledUnder,
  };
}
