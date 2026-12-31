import type { PrintedStory } from "./Layout.ts";
import { wholeSentences } from "./Sentences.ts";
import { lineCount, type MeasuredText, type MeasureText, type TypeSize, widestWord } from "./TextFit.ts";

/** A headline as one place on the page sets it. */
export type HeadlineSize = TypeSize & {
  /** The most it grows with the reader's text size. */
  maxScale: number;
  /** The text it stands above, which it is always larger than. */
  above: { size: number; maxScale: number };
};

/** The sizes a story is set in, in points at the default text size, from the design tokens of packages/ui. */
export type StoryMeasures = {
  headline: HeadlineSize;
  summary: TypeSize;
  credit: TypeSize;
  /** Between a story's picture, headline, summary and source. */
  gap: number;
  /** Above and below a story. */
  padding: number;
};

/** The space a group of stories is set in: the paper between its margins. */
export type ColumnSpace = {
  columns: number;
  columnWidth: number;
  columnGap: number;
  fontScale: number;
  /** A story in one column, and one that goes across several. */
  measures: { column: StoryMeasures; across: StoryMeasures };
  measureText: MeasureText;
  /** A picture's width for its height, and how many times taller it may get to fill its column. */
  pictures: { proportion: number; tallest: number };
};

/** What a text is measured with, besides its size. */
export type TextSpace = Pick<ColumnSpace, "fontScale" | "measureText">;

/** A story in a column, with a picture as tall as makes its column end with the others. */
export type ColumnStory = PrintedStory & {
  pictureHeight: number | null;
  /** All of its summary, of which its standfirst prints the first sentences. */
  summary: string | null;
};

/** One row of a group: a story across the first columns, where there is one, and the others column by column. */
export type StoryBlock = {
  across: { story: PrintedStory; width: number } | null;
  columns: ColumnStory[][];
  columnWidth: number;
};

/**
 * How narrow a column may be, in points at the default text size, by how many there are. Two fit most iPhones, three a
 * window of 600 points and four one of 1,000 (docs/specs/026-the-morning-broadsheet.md, item 3).
 */
const narrowestColumn = { 4: 217, 3: 166, 2: 144 };
export const mostColumns = 4;
/** Stories in one column of one row: a row is drawn at once, so it stays short enough to scroll smoothly. */
export const storiesPerColumn = 3;
/**
 * How many lines of summary a story starts with, when its first sentence needs more, and to fill its column
 * (docs/specs/016-a-warmer-paper.md, item 13).
 */
const summaryLines = { atFirst: 3, longSentence: 7, toFill: 8 };
/** A picture's width for its height: in a column, and wider than one. */
export const pictureProportion = { column: 4 / 3, wide: 3 / 2 };
export const columnPictures: ColumnSpace["pictures"] = { proportion: pictureProportion.column, tallest: 1.2 };
/** Columns may end this many summary lines apart. */
const largestHoleLines = 3;
/** Widths are estimates, so a word counts as this much wider before it is trusted to a column. */
const wordMargin = 1.09;
/** The smallest a headline is set to keep a long word whole, as a multiple of the text under it. */
const smallestHeadline = 1.05;

/** How many columns fit, from the paper's width between its margins and the reader's text size. */
export function columnsThatFit(width: number, columnGap: number, fontScale: number): number {
  const scale = Math.max(fontScale, 1);
  for (const count of [mostColumns, 3, 2] as const) {
    if (Math.floor((width - (count - 1) * columnGap) / count) >= narrowestColumn[count] * scale) {
      return count;
    }
  }
  return 1;
}

/**
 * How wide the paper is between its margins, in a window with so much room. With large text there are few columns, and
 * the paper stays so narrow that none is wider than the longest line of text (docs/specs/019-one-wide-page.md, item 5).
 * Columns are a whole number of points wide: iOS measures a text at its exact width but draws it at whole pixels, so in
 * a column of 205.6 points a headline that just fits 206 kept room for a line it didn't need.
 */
export function paperWidth(room: number, columnGap: number, fontScale: number, longestLine: number): number {
  const columns = columnsThatFit(room, columnGap, fontScale);
  const columnWidth = Math.floor(Math.min((room - (columns - 1) * columnGap) / columns, longestLine));
  return columns * columnWidth + (columns - 1) * columnGap;
}

function sizeAt(fontScale: number, { size, maxScale }: { size: number; maxScale: number }): number {
  return size * Math.min(fontScale, maxScale);
}

/**
 * The share of its size at which the longest word of a headline fits a width whole: 1 for nearly every headline. It
 * stays larger than the text under it (spec 004), so a word too long even then breaks.
 */
export function headlineScale(text: MeasuredText, headline: HeadlineSize, fontScale: number, width: number): number {
  const size = sizeAt(fontScale, headline);
  const widest = widestWord(text, size) * wordMargin;
  const smallest = (smallestHeadline * sizeAt(fontScale, headline.above)) / size;
  return widest <= width ? 1 : Math.max(Math.floor((width / widest) * 100) / 100, smallest);
}

export function widthOf(span: number, space: ColumnSpace): number {
  return span * space.columnWidth + (span - 1) * space.columnGap;
}

/** How many columns a story needs for its longest word to stay whole at full size, or all of them. */
export function spanOf(story: PrintedStory, space: ColumnSpace): number {
  const { column, across } = space.measures;
  const { measureText } = space;
  if (
    headlineScale(measureText(story.headline, column.headline), column.headline, space.fontScale, space.columnWidth) ===
    1
  ) {
    return 1;
  }
  const text = measureText(story.headline, across.headline);
  let span = 2;
  while (span < space.columns && headlineScale(text, across.headline, space.fontScale, widthOf(span, space)) < 1) {
    span += 1;
  }
  return span;
}

/** About how tall a story is, from what it prints. */
export function heightOf(
  story: PrintedStory,
  picture: number,
  width: number,
  { headline, summary, credit, gap, padding }: StoryMeasures,
  { fontScale, measureText }: TextSpace,
): number {
  const scale = Math.min(fontScale, headline.above.maxScale);
  const headlineScaled = Math.min(fontScale, headline.maxScale);
  const linesOf = (text: string, type: TypeSize, typeScale = scale, share = 1): number =>
    lineCount(measureText(text, type), type.size * typeScale * share, width);
  const parts = [
    picture,
    story.section === null ? 0 : credit.lineHeight * scale,
    linesOf(story.headline, headline, headlineScaled, story.headlineScale) *
      headline.lineHeight *
      headlineScaled *
      story.headlineScale,
    story.standfirst === null ? 0 : linesOf(story.standfirst, summary) * summary.lineHeight * scale,
    linesOf(story.source, credit) * credit.lineHeight * scale,
  ].filter((part) => part > 0);
  return parts.reduce((sum, part) => sum + part, 0) + (parts.length - 1) * gap + 2 * padding;
}

function summaryLineCount(
  text: string,
  width: number,
  { headline, summary }: StoryMeasures,
  { fontScale, measureText }: TextSpace,
): number {
  return lineCount(measureText(text, summary), summary.size * Math.min(fontScale, headline.above.maxScale), width);
}

/** The first sentences of a summary that fit in so many lines, by default those a long sentence gets. */
export function sentencesIn(
  summary: string | null,
  width: number,
  measures: StoryMeasures,
  space: TextSpace,
  lines = summaryLines.longSentence,
): string | null {
  return summary === null
    ? null
    : wholeSentences(summary, (part) => summaryLineCount(part, width, measures, space) <= lines);
}

export function columnStory(story: PrintedStory, space: ColumnSpace): ColumnStory {
  const { standfirst: summary } = story;
  const { columnWidth, measures } = space;
  return {
    ...story,
    summary,
    standfirst:
      sentencesIn(summary, columnWidth, measures.column, space, summaryLines.atFirst) ??
      sentencesIn(summary, columnWidth, measures.column, space),
    pictureHeight: story.imageUrl === null ? null : Math.round(columnWidth / space.pictures.proportion),
  };
}

export function columnHeight(
  stories: ColumnStory[],
  space: TextSpace & Pick<ColumnSpace, "columnWidth" | "measures">,
): number {
  return stories.reduce(
    (sum, story) => sum + heightOf(story, story.pictureHeight ?? 0, space.columnWidth, space.measures.column, space),
    0,
  );
}

function summaryLineHeight({ measures: { column }, fontScale }: ColumnSpace): number {
  return column.summary.lineHeight * Math.min(fontScale, column.headline.above.maxScale);
}

/** How far apart columns may end, in points. */
export function largestHole(space: ColumnSpace): number {
  return largestHoleLines * summaryLineHeight(space);
}

/** How a story in a column can grow, in points: by more sentences of its summary, shortest first, and by its picture. */
export function growthOf(story: ColumnStory, space: ColumnSpace): { summaries: number[]; picture: number } {
  const summaries: number[] = [];
  if (story.summary !== null) {
    const height = columnHeight([story], space);
    wholeSentences(story.summary, (standfirst) => {
      const fits = summaryLineCount(standfirst, space.columnWidth, space.measures.column, space) <= summaryLines.toFill;
      const added = columnHeight([{ ...story, standfirst }], space) - height;
      if (fits && added > 0) {
        summaries.push(added);
      }
      return fits;
    });
  }
  return { summaries, picture: (story.pictureHeight ?? 0) * (space.pictures.tallest - 1) };
}

/** Makes a column end near the others: more of its summaries first, from its last story up, then taller pictures. */
export function filledTo(target: number, column: ColumnStory[], space: ColumnSpace): ColumnStory[] {
  let room = target - columnHeight(column, space);
  const withSummaries = column.toReversed().map((story) => {
    if (story.summary === null || room <= 0) {
      return story;
    }
    const added = (standfirst: string): number =>
      columnHeight([{ ...story, standfirst }], space) - columnHeight([story], space);
    const standfirst = wholeSentences(
      story.summary,
      (part) =>
        summaryLineCount(part, space.columnWidth, space.measures.column, space) <= summaryLines.toFill &&
        added(part) <= room,
    );
    if (standfirst === null) {
      return story;
    }
    room -= added(standfirst);
    return { ...story, standfirst };
  });
  return withSummaries.toReversed().map((story) => {
    if (story.pictureHeight === null || room <= 0) {
      return story;
    }
    const taller = Math.min(room, story.pictureHeight * (space.pictures.tallest - 1));
    room -= taller;
    return { ...story, pictureHeight: Math.round(story.pictureHeight + taller) };
  });
}

/** Each story, best first, under the column that ends highest so far. */
function sideBySide(stories: PrintedStory[], space: ColumnSpace): ColumnStory[][] {
  const columns = Array.from({ length: space.columns }, () => ({ stories: [] as ColumnStory[], height: 0 }));
  for (const story of stories) {
    const placed = columnStory(story, space);
    const shortest = columns
      .filter((column) => column.stories.length < storiesPerColumn)
      .reduce((best, column) => (column.height < best.height ? column : best));
    shortest.stories.push(placed);
    shortest.height += columnHeight([placed], space);
  }
  const tallest = Math.max(...columns.map(({ height }) => height));
  return columns.map((column) => filledTo(tallest, column.stories, space));
}

/** How far apart the first and last column end. */
function holeIn(columns: ColumnStory[][], space: ColumnSpace): number {
  const heights = columns.map((column) => columnHeight(column, space));
  return Math.max(...heights) - Math.min(...heights);
}

/** A story across so many columns, or more when too few of the next stories can stand beside it and end with it. */
function acrossBlock(story: PrintedStory, span: number, next: PrintedStory[], space: ColumnSpace): StoryBlock {
  const { across } = space.measures;
  const width = widthOf(span, space);
  const printed = {
    ...story,
    standfirst: sentencesIn(story.standfirst, width, across, space),
    headlineScale: headlineScale(
      space.measureText(story.headline, across.headline),
      across.headline,
      space.fontScale,
      width,
    ),
  };
  const height = heightOf(printed, story.imageUrl === null ? 0 : width / pictureProportion.wide, width, across, space);
  const columns: ColumnStory[][] = [];
  let left = next.map((candidate) => columnStory(candidate, space));
  while (columns.length < space.columns - span && left.length > 0) {
    let count = 1;
    while (count < Math.min(left.length, storiesPerColumn) && columnHeight(left.slice(0, count + 1), space) <= height) {
      count += 1;
    }
    const column = filledTo(height, left.slice(0, count), space);
    if (Math.abs(columnHeight(column, space) - height) > largestHole(space)) {
      break;
    }
    columns.push(column);
    left = left.slice(count);
  }
  return columns.length < space.columns - span
    ? acrossBlock(story, space.columns - columns.length, next, space)
    : { across: { story: printed, width }, columns, columnWidth: space.columnWidth };
}

/**
 * How many of these stories, best first, make up the next row of columns; 0 when the first should not, because the
 * columns would leave a hole with it and not without it, or whatever is tried.
 */
function rowSize(run: PrintedStory[], space: ColumnSpace): number {
  const endTogether = (stories: PrintedStory[]): boolean =>
    stories.length >= space.columns && holeIn(sideBySide(stories, space), space) <= largestHole(space);
  const rows = Math.ceil(run.length / (space.columns * storiesPerColumn));
  // As many in each column where it can be, because a last story alone leaves a hole.
  const most = Math.min(Math.ceil(run.length / rows / space.columns) * space.columns, run.length);
  if (endTogether(run.slice(0, most))) {
    return most;
  }
  if (endTogether(run.slice(1, most))) {
    return 0;
  }
  let count = most - 1;
  while (count > 0 && !endTogether(run.slice(0, count))) {
    count -= 1;
  }
  return count;
}

/** The same paper in fewer, wider columns. */
function inFewer(columns: number, space: ColumnSpace): ColumnSpace {
  const width = widthOf(space.columns, space);
  return { ...space, columns, columnWidth: (width - (columns - 1) * space.columnGap) / columns };
}

/** The next stories side by side, in fewer and wider columns when the narrowest would leave a hole. Null when all would. */
function columnsBlock(run: PrintedStory[], space: ColumnSpace): StoryBlock | null {
  for (let columns = space.columns; columns > 1; columns -= 1) {
    const fewer = inFewer(columns, space);
    const size = rowSize(run, fewer);
    if (size > 0) {
      return { across: null, columns: sideBySide(run.slice(0, size), fewer), columnWidth: fewer.columnWidth };
    }
  }
  return null;
}

/**
 * Sets stories in columns, best first (docs/specs/016-a-warmer-paper.md, items 6 and 7). A story whose headline has
 * a word too long for a column goes across as many columns as the word needs, in its place in the order. So does the
 * first of stories that would leave a hole side by side.
 */
export function inColumns(stories: PrintedStory[], space: ColumnSpace): StoryBlock[] {
  const spans = stories.map((story) => spanOf(story, space));
  /** The stories from here up to the next one with a long word. */
  const runFrom = (start: number): PrintedStory[] => {
    const long = spans.findIndex((span, index) => index >= start && span > 1);
    return stories.slice(start, long === -1 ? undefined : long);
  };

  const blocks: StoryBlock[] = [];
  for (let start = 0; start < stories.length;) {
    const run = runFrom(start);
    const span = run.length === 0 ? (spans[start] as number) : 2;
    const block =
      columnsBlock(run, space) ?? acrossBlock(stories[start] as PrintedStory, span, runFrom(start + 1), space);
    blocks.push(block);
    start += block.columns.flat().length + (block.across === null ? 0 : 1);
  }
  return blocks;
}
