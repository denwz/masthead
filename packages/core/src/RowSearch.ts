import { storiesPerColumn } from "./Columns.ts";

/** From how tall to how tall a story, or a column of them, can be made. */
export type Range = { least: number; most: number };

/** What a page has to place: the main story, and the later ones best first. */
export type ToPlace = {
  columns: number;
  /** The heights of the main story across so many columns, from two up to all of them. */
  main: { span: number; height: Range }[];
  later: Range[];
  /** The heights of the later stories when one of them goes across the two columns under the main story. */
  acrossTwo: Range[];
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
 * What a way to set the page costs beyond the holes it leaves, in points: a main story wider than it should be, a later
 * story across the page because the columns had no room for it, and every place a story moves from its rank.
 */
const costs = { widerMain: 60, storyLeftOver: 300, shareOfSmallHole: 0.1, movedStory: 2 };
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

/** What it costs that these end apart, once each has grown as far as it can to end with the tallest. */
function costOfHole(ends: readonly Range[], largestHole: number): number {
  let end = 0;
  let shortest = Infinity;
  for (const { least, most } of ends) {
    end = Math.max(end, least);
    shortest = Math.min(shortest, most);
  }
  const hole = Math.max(end - shortest, 0);
  return Math.max(hole - largestHole, 0) + costs.shareOfSmallHole * hole;
}

function columnRange(column: readonly number[], { later }: ToPlace, above: Range = { least: 0, most: 0 }): Range {
  const range = { ...above };
  for (const index of column) {
    const story = later[index] as Range;
    range.least += story.least;
    range.most += story.most;
  }
  return range;
}

/** What stands in a row besides its columns of later stories: the main story, and one that goes across under it. */
type Beside = { besideCount: number; main: Range; acrossUnder: number | null };

/** Where everything in a row ends. The main story does too, unless other stories stand under it. */
function endsOf(columns: number[][], beside: Beside | null, page: ToPlace): Range[] {
  if (beside === null) {
    return columns.map((column) => columnRange(column, page));
  }
  const { besideCount, main, acrossUnder } = beside;
  const ends = columns.map((column, position) => columnRange(column, page, position < besideCount ? undefined : main));
  if (columns.length > besideCount) {
    return ends;
  }
  const under = acrossUnder === null ? { least: 0, most: 0 } : (page.acrossTwo[acrossUnder] as Range);
  return [...ends, { least: main.least + under.least, most: main.most + under.most }];
}

/**
 * Lets stories change columns while that makes the row end more evenly. The best stays first in the first column, and
 * those beside the main story stay better than those under it.
 */
function evened<R extends Row>(row: Priced<R>, beside: Beside | null, page: ToPlace): Priced<R> {
  const first = Math.min(...row.columns.flat());
  const besideCount = beside?.besideCount ?? row.columns.length;
  const ends = endsOf(row.columns, beside, page);
  const columns = row.columns.map((column) => [...column]);
  const costOfOrder = row.cost - costOfHole(ends, page.largestHole);
  let moved = 0;
  for (;;) {
    const now = costOfHole(ends, page.largestHole) + moved;
    let best = { cost: now, moved, from: 0, to: 0, one: 0, other: 0 };
    columns.forEach((column, from) => {
      for (let to = from + 1; to < (from < besideCount ? besideCount : columns.length); to += 1) {
        for (const one of column.filter((index) => index !== first)) {
          for (const other of columns[to] as number[]) {
            change(ends, from, to, page.later[one] as Range, page.later[other] as Range);
            const distance = moved + costs.movedStory * Math.abs(one - other);
            const cost = costOfHole(ends, page.largestHole) + distance;
            change(ends, from, to, page.later[other] as Range, page.later[one] as Range);
            if (cost < best.cost) {
              best = { cost, moved: distance, from, to, one, other };
            }
          }
        }
      }
    });
    if (best.cost === now) {
      return { ...row, columns, cost: costOfOrder + now };
    }
    const { from, to, one, other } = best;
    change(ends, from, to, page.later[one] as Range, page.later[other] as Range);
    columns[from] = replaced(columns[from] as number[], one, other);
    columns[to] = replaced(columns[to] as number[], other, one);
    moved = best.moved;
  }
}

/** Moves the ends of two columns as if a story of each stood in the other. */
function change(ends: Range[], from: number, to: number, one: Range, other: Range): void {
  const [left, right] = [ends[from] as Range, ends[to] as Range];
  left.least += other.least - one.least;
  left.most += other.most - one.most;
  right.least += one.least - other.least;
  right.most += one.most - other.most;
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
    const alone = costAfter(1) + (page.tooWide[start] === true ? 0 : costs.storyLeftOver);
    const inColumns = ways.flatMap((counts): Priced<Row>[] => {
      const count = total(counts);
      if (!canStand(page, start, count)) {
        return [];
      }
      const columns = dealt(start, counts);
      const cost = costOfHole(endsOf(columns, null, page), page.largestHole) + costAfter(count);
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
  const heightOf = (span: number): Range => page.main.find((main) => main.span === span)?.height as Range;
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
          costOfHole(endsOf(columns, { ...row, main: height }, page), page.largestHole) +
          (span === narrowest ? 0 : costs.widerMain) +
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
