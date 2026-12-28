import { storiesPerColumn } from "./Columns.ts";

/**
 * How tall a story is at least, and what it can grow by, in points: by one of these longer summaries, shortest first,
 * and by as much of this as is needed for its picture.
 */
export type Height = { least: number; summaries: number[]; picture: number };

/** What a page has to place: the main story, and the later ones best first. */
export type ToPlace = {
  columns: number;
  /** The heights of the main story across so many columns, from two up to all of them. */
  main: { span: number; height: Height }[];
  later: Height[];
  /** The heights of the later stories when one of them goes across the two columns under the main story. */
  acrossTwo: Height[];
  /** Which later stories have a word too long for a column. */
  tooWide: boolean[];
  /** How far apart columns may end. */
  largestHole: number;
};

/** Stories side by side: which of the later ones, by their place in the ranking, stand in each column. */
export type Row = { columns: number[][]; count: number };

/**
 * The first row. The first columns stand beside the main story, and any others under it. Instead of those, one story
 * can go across under it.
 */
export type MainRow = Row & { span: number; besideCount: number; acrossUnder: number | null };

type Priced<R extends Row> = R & { cost: number };

/**
 * What a way to set the page costs beyond the holes it leaves, in points: each column more for the main story, any
 * story across the whole page because the columns had no room for it, and every place a story moves from its rank.
 */
const costs = { widerMain: 20, acrossPage: 60, shareOfSmallHole: 0.1, movedStory: 2 };
/** Of the ways to set a row, how many are tried with stories changing columns. */
const waysToEven = 12;

/** Every way to put one to three stories in each of so many columns. */
function countsFor(columns: number): number[][] {
  if (columns === 0) {
    return [[]];
  }
  const fewer = countsFor(columns - 1);
  return Array.from({ length: storiesPerColumn }, (_, index) => index + 1).flatMap((count) =>
    fewer.map((counts) => [count, ...counts]),
  );
}

function total(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

/** Deals the stories from one on out to columns, best first: the first of every column, then the second. */
function dealt(start: number, counts: readonly number[]): number[][] {
  const columns = counts.map((): number[] => []);
  let next = start;
  for (let place = 0; place < storiesPerColumn; place += 1) {
    counts.forEach((count, column) => {
      if (place < count) {
        columns[column]?.push(next);
        next += 1;
      }
    });
  }
  return columns;
}

function cheapest<T extends { cost: number }>(ways: T[]): T {
  return ways.reduce((best, way) => (way.cost < best.cost ? way : best));
}

function leastOf(stack: readonly Height[]): number {
  return stack.reduce((sum, { least }) => sum + least, 0);
}

/** How much short of an end these stories stay when they grow like the columns that are drawn: last summary first. */
function shortOf(end: number, stack: readonly Height[]): number {
  let pictures = 0;
  const room = stack.reduceRight(
    (left, { summaries, picture }) => {
      pictures += picture;
      return left - (summaries.findLast((added) => added <= left) ?? 0);
    },
    end - leastOf(stack),
  );
  return Math.max(room - pictures, 0);
}

/** What it costs that these end apart, once each has grown as far as it can to end with the tallest. */
function costOfHole(stacks: readonly Height[][], largestHole: number): number {
  const end = Math.max(...stacks.map(leastOf));
  const hole = Math.max(...stacks.map((stack) => shortOf(end, stack)));
  return Math.max(hole - largestHole, 0) + costs.shareOfSmallHole * hole;
}

/** What stands in a row besides its columns of later stories: the main story, and one that goes across under it. */
type Beside = { besideCount: number; main: Height; acrossUnder: number | null };

/** What stands above each end of a row. The main story has an end too, unless other stories stand under it. */
function stacksOf(columns: number[][], beside: Beside | null, page: ToPlace): Height[][] {
  const heights = columns.map((column) => column.map((index) => page.later[index] as Height));
  if (beside === null) {
    return heights;
  }
  const { besideCount, main, acrossUnder } = beside;
  if (columns.length > besideCount) {
    return heights.map((column, position) => (position < besideCount ? column : [main, ...column]));
  }
  return [...heights, acrossUnder === null ? [main] : [main, page.acrossTwo[acrossUnder] as Height]];
}

/**
 * Lets stories change columns while that makes the row end more evenly. The best stays first in the first column, and
 * those beside the main story stay better than those under it.
 */
function evened<R extends Row>(row: Priced<R>, beside: Beside | null, page: ToPlace): Priced<R> {
  const first = Math.min(...row.columns.flat());
  const besideCount = beside?.besideCount ?? row.columns.length;
  const holeOf = (columns: number[][]): number => costOfHole(stacksOf(columns, beside, page), page.largestHole);
  const costOfOrder = row.cost - holeOf(row.columns);
  let { columns } = row;
  let moved = 0;
  for (;;) {
    const now = holeOf(columns) + moved;
    let best = { cost: now, moved, columns };
    columns.forEach((column, from) => {
      for (let to = from + 1; to < (from < besideCount ? besideCount : columns.length); to += 1) {
        for (const one of column.filter((index) => index !== first)) {
          for (const other of columns[to] as number[]) {
            const distance = moved + costs.movedStory * Math.abs(one - other);
            if (distance >= best.cost) {
              continue;
            }
            const changed = columns
              .with(from, replaced(column, one, other))
              .with(to, replaced(columns[to] as number[], other, one));
            const cost = holeOf(changed) + distance;
            if (cost < best.cost) {
              best = { cost, moved: distance, columns: changed };
            }
          }
        }
      }
    });
    if (best.cost === now) {
      return { ...row, columns, cost: costOfOrder + now };
    }
    ({ moved, columns } = best);
  }
}

function replaced(column: number[], one: number, other: number): number[] {
  return column.map((index) => (index === one ? other : index)).toSorted((left, right) => left - right);
}

/** Whether so many stories from one on can all stand in columns. */
function canStand({ later, tooWide }: ToPlace, start: number, count: number): boolean {
  return start + count <= later.length && !tooWide.slice(start, start + count).includes(true);
}

function mostPromising<R extends Row>(ways: Priced<R>[]): Priced<R>[] {
  return ways.toSorted((left, right) => left.cost - right.cost).slice(0, waysToEven);
}

/** The best next row for the stories from each one on, from the last back, so that each knows what follows it. */
function rowsOfColumns(page: ToPlace): Priced<Row>[] {
  const ways = countsFor(page.columns);
  const rows: Priced<Row>[] = [{ columns: [], count: 0, cost: 0 }];
  for (let start = page.later.length - 1; start >= 0; start -= 1) {
    const costAfter = (count: number): number => (rows[count - 1] as Priced<Row>).cost;
    const alone = costAfter(1) + (page.tooWide[start] === true ? 0 : costs.acrossPage);
    const inColumns = ways.flatMap((counts): Priced<Row>[] => {
      const count = total(counts);
      if (!canStand(page, start, count)) {
        return [];
      }
      const columns = dealt(start, counts);
      const cost = costOfHole(stacksOf(columns, null, page), page.largestHole) + costAfter(count);
      return [{ columns, count, cost }];
    });
    const evenedOut = mostPromising(inColumns).map((row) => evened(row, null, page));
    rows.unshift(cheapest([{ columns: [], count: 1, cost: alone }, ...evenedOut]));
  }
  return rows;
}

/** What can stand under a main story so many columns wide: nothing, one story across, or a column under each of its own. */
function waysUnder(span: number): { counts: number[]; across: boolean }[] {
  const nothing = { counts: [], across: false };
  return span === 0
    ? [nothing]
    : [nothing, { counts: [], across: true }, ...countsFor(span).map((counts) => ({ counts, across: false }))];
}

/**
 * Chooses the rows of a wide page: which stories stand beside the main one and under it, and which in the rows after
 * that. A row without columns is one story by itself. Of all ways it takes the one with the smallest holes.
 */
export function findRows(page: ToPlace): { main: MainRow; later: Row[] } {
  const after = rowsOfColumns(page);
  const heightOf = (span: number): Height => page.main.find((main) => main.span === span)?.height as Height;
  const [{ span: narrowest }] = page.main as [ToPlace["main"][number]];
  const ways = page.main.flatMap(({ span, height }) =>
    countsFor(page.columns - span).flatMap((besideCounts) =>
      waysUnder(span === narrowest ? span : 0).flatMap(({ counts, across }): Priced<MainRow>[] => {
        const besideStories = total(besideCounts);
        const inColumns = besideStories + total(counts);
        const count = inColumns + (across ? 1 : 0);
        if (!canStand(page, 0, inColumns) || count > page.later.length) {
          return [];
        }
        const columns = [...dealt(0, besideCounts), ...dealt(besideStories, counts)];
        const row = { span, besideCount: besideCounts.length, acrossUnder: across ? inColumns : null };
        const cost =
          costOfHole(stacksOf(columns, { ...row, main: height }, page), page.largestHole) +
          (span === page.columns ? costs.acrossPage : costs.widerMain * (span - narrowest)) +
          (after[count] as Priced<Row>).cost;
        return [{ ...row, columns, count, cost }];
      }),
    ),
  );
  const main = cheapest(mostPromising(ways).map((row) => evened(row, { ...row, main: heightOf(row.span) }, page)));
  const later: Row[] = [];
  for (let start = main.count; start < page.later.length;) {
    const row = after[start] as Row;
    later.push(row);
    start += row.count;
  }
  return { main, later };
}
