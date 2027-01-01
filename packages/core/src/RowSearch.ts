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
  /** Their heights below the first story of a column. */
  lower: Height[];
  /** The heights of the later stories when one of them goes across the two columns under the main story. */
  acrossTwo: Height[];
  /** Which later stories have a word too long for a column. */
  tooWide: boolean[];
  /** How far apart columns may end. */
  largestHole: number;
  /** Whether every story belongs in the first row, where that is possible. */
  inOneRow: boolean;
};

/** Stories side by side: which of the later ones, by their place in the ranking, stand in each column. */
export type Row = { columns: number[][]; count: number };

/**
 * The first row. The first columns stand beside the main story, and any others under it. Instead of those, one story
 * can go across under it.
 */
export type MainRow = Row & { span: number; besideCount: number; acrossUnder: number | null };

/** A row with what it costs besides its hole: what follows it on the page, and what it breaks of the usual order. */
type Way<R extends Row> = { row: R; besides: number };
type Priced<W> = W & { cost: number };

/**
 * What a way to set the page costs beyond the holes it leaves, in points: each column more for the main story, any
 * story across the whole page because the columns had no room for it, stories left over when all belong in the first
 * row, and every place a story moves from its rank.
 */
const costs = { widerMain: 20, acrossPage: 60, leftOver: 1000, shareOfSmallHole: 0.1, movedStory: 2 };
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

function leastOf(stack: readonly Height[]): number {
  let least = 0;
  for (const height of stack) {
    least += height.least;
  }
  return least;
}

/** How much short of an end these stories stay when they grow like the columns that are drawn: last summary first. */
function shortOf(end: number, least: number, stack: readonly Height[]): number {
  let room = end - least;
  let pictures = 0;
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    const { summaries, picture } = stack[index] as Height;
    pictures += picture;
    const left = room;
    room -= summaries.findLast((added) => added <= left) ?? 0;
  }
  return Math.max(room - pictures, 0);
}

/**
 * What it costs that these end apart, once each has grown as far as it can to end with the tallest. Infinity as soon as
 * that is too much: the search asks this many thousand times for one page, and most answers are only "worse".
 */
function costOfHole(stacks: readonly Height[][], largestHole: number, tooMuch: number): number {
  const least = stacks.map(leastOf);
  const end = Math.max(...least);
  let cost = 0;
  for (const [index, stack] of stacks.entries()) {
    const hole = shortOf(end, least[index] as number, stack);
    cost = Math.max(cost, Math.max(hole - largestHole, 0) + costs.shareOfSmallHole * hole);
    if (cost >= tooMuch) {
      return Infinity;
    }
  }
  return cost;
}

/** What stands in a row besides its columns of later stories: the main story, and one that goes across under it. */
type Beside = { besideCount: number; main: Height; acrossUnder: number | null };

/** What stands above the end of one column: its stories, and the main story if it stands on top of them. */
function stackOf(column: readonly number[], position: number, beside: Beside | null, page: ToPlace): Height[] {
  const heights = column.map((index, place) => (place === 0 ? page.later : page.lower)[index] as Height);
  return beside === null || position < beside.besideCount ? heights : [beside.main, ...heights];
}

/** What stands above each end of a row. The main story has an end too, unless other stories stand under it. */
function stacksOf(columns: number[][], beside: Beside | null, page: ToPlace): Height[][] {
  const stacks = columns.map((column, position) => stackOf(column, position, beside, page));
  if (beside !== null && columns.length === beside.besideCount) {
    const { main, acrossUnder } = beside;
    stacks.push(acrossUnder === null ? [main] : [main, page.acrossTwo[acrossUnder] as Height]);
  }
  return stacks;
}

/**
 * Lets stories change columns while that makes the row end more evenly. The best stays first in the first column, and
 * those beside the main story stay better than those under it.
 */
function evened<R extends Row>(
  { row, besides, cost }: Priced<Way<R>>,
  beside: Beside | null,
  page: ToPlace,
): Priced<R> {
  const first = Math.min(...row.columns.flat());
  const besideCount = beside?.besideCount ?? row.columns.length;
  let { columns } = row;
  let stacks = stacksOf(columns, beside, page);
  let now = { cost: cost - besides, moved: 0 };
  for (;;) {
    let best = { ...now, columns, stacks };
    columns.forEach((column, from) => {
      for (let to = from + 1; to < (from < besideCount ? besideCount : columns.length); to += 1) {
        for (const one of column.filter((index) => index !== first)) {
          for (const other of columns[to] as number[]) {
            const moved = now.moved + costs.movedStory * Math.abs(one - other);
            if (moved >= best.cost) {
              continue;
            }
            const here = replaced(column, one, other);
            const there = replaced(columns[to] as number[], other, one);
            const changed = [...stacks];
            changed[from] = stackOf(here, from, beside, page);
            changed[to] = stackOf(there, to, beside, page);
            const swapped = costOfHole(changed, page.largestHole, best.cost - moved) + moved;
            if (swapped < best.cost) {
              best = { cost: swapped, moved, columns: columns.with(from, here).with(to, there), stacks: changed };
            }
          }
        }
      }
    });
    if (best.cost === now.cost) {
      return { ...row, columns, cost: besides + now.cost };
    }
    ({ columns, stacks } = best);
    now = { cost: best.cost, moved: best.moved };
  }
}

function replaced(column: number[], one: number, other: number): number[] {
  return column.map((index) => (index === one ? other : index)).sort((left, right) => left - right);
}

/** Whether so many stories from one on can all stand in columns. */
function canStand({ later, tooWide }: ToPlace, start: number, count: number): boolean {
  return start + count <= later.length && !tooWide.slice(start, start + count).includes(true);
}

/** The cheapest ways to set a row so far, the cheapest first, and no more than are tried with stories changing columns. */
class MostPromising<R extends Row> {
  readonly ways: Priced<Way<R>>[] = [];

  /** Adds a way if it is among the cheapest. No hole costs less than nothing, so most aren't even dealt out. */
  add(besides: number, deal: () => R, beside: Beside | null, page: ToPlace): void {
    const dearest = this.ways.length < waysToEven ? Infinity : (this.ways.at(-1) as Priced<Way<R>>).cost;
    if (besides >= dearest) {
      return;
    }
    const row = deal();
    const cost = besides + costOfHole(stacksOf(row.columns, beside, page), page.largestHole, dearest - besides);
    if (cost < dearest) {
      const dearer = this.ways.findIndex((way) => way.cost > cost);
      this.ways.splice(dearer === -1 ? this.ways.length : dearer, 0, { row, besides, cost });
      this.ways.length = Math.min(this.ways.length, waysToEven);
    }
  }
}

/** The best next row for the stories from each one on, from the last back, so that each knows what follows it. */
function rowsOfColumns(page: ToPlace): Priced<Row>[] {
  const ways = countsFor(page.columns).map((counts) => ({ counts, count: total(counts) }));
  const rows: Priced<Row>[] = [{ columns: [], count: 0, cost: 0 }];
  for (let start = page.later.length - 1; start >= 0; start -= 1) {
    const costAfter = (count: number): number => (rows[count - 1] as Priced<Row>).cost;
    const promising = new MostPromising<Row>();
    for (const { counts, count } of ways) {
      if (canStand(page, start, count)) {
        promising.add(costAfter(count), () => ({ columns: dealt(start, counts), count }), null, page);
      }
    }
    const alone = costAfter(1) + (page.tooWide[start] === true ? 0 : costs.acrossPage);
    rows.unshift(cheapest(promising.ways, { columns: [], count: 1, cost: alone }, () => null, page));
  }
  return rows;
}

/** The cheapest of these ways once stories have changed columns, unless one that is known already is as cheap. */
function cheapest<R extends Row>(
  ways: Priced<Way<R>>[],
  known: Priced<R> | null,
  besideOf: (row: R) => Beside | null,
  page: ToPlace,
): Priced<R> {
  let best = known;
  for (const way of ways) {
    if (best === null || way.besides < best.cost) {
      const row = evened(way, besideOf(way.row), page);
      best = best === null || row.cost < best.cost ? row : best;
    }
  }
  return best as Priced<R>;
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
  const promising = new MostPromising<MainRow>();
  for (const { span, height } of page.main) {
    const ofSpan = span === page.columns ? costs.acrossPage : costs.widerMain * (span - narrowest);
    for (const besideCounts of countsFor(page.columns - span)) {
      const besideStories = total(besideCounts);
      for (const { counts, across } of waysUnder(span === narrowest ? span : 0)) {
        const inColumns = besideStories + total(counts);
        const count = inColumns + (across ? 1 : 0);
        if (!canStand(page, 0, inColumns) || count > page.later.length) {
          continue;
        }
        const left = page.inOneRow && count < page.later.length ? costs.leftOver : 0;
        const row = { span, count, besideCount: besideCounts.length, acrossUnder: across ? inColumns : null };
        const deal = (): MainRow => ({
          ...row,
          columns: [...dealt(0, besideCounts), ...dealt(besideStories, counts)],
        });
        promising.add(ofSpan + left + (after[count] as Priced<Row>).cost, deal, { ...row, main: height }, page);
      }
    }
  }
  const main = cheapest(promising.ways, null, (row) => ({ ...row, main: heightOf(row.span) }), page);
  const later: Row[] = [];
  for (let start = main.count; start < page.later.length;) {
    const row = after[start] as Row;
    later.push(row);
    start += row.count;
  }
  return { main, later };
}
