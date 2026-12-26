import { type ColumnStory, columnHeight } from "./Columns.ts";
import type { LayoutOptions, LayoutRow } from "./Layout.ts";
import { rememberingMeasure } from "./TextFit.ts";
import { heightAcross } from "./WidePage.ts";

/** Something the reader can be at, and about how far down its row it starts, in points. */
type Anchor = { key: string; top: number };

/** The stories of these columns, which start so far down. */
function inColumns(columns: ColumnStory[][], top: number, columnWidth: number, layout: LayoutOptions): Anchor[] {
  const space = { ...layout, columnWidth, measureText: rememberingMeasure() };
  return columns.flatMap((column) =>
    column.map(({ key }, index) => ({ key, top: top + columnHeight(column.slice(0, index), space) })),
  );
}

function anchorsIn(row: LayoutRow, layout: LayoutOptions): Anchor[] {
  switch (row.kind) {
    case "sectionHead":
      return [{ key: row.key, top: 0 }];
    case "lead":
    case "sectionLead":
    case "story":
    case "across":
      return [{ key: row.story.key, top: 0 }];
    case "briefs":
      return row.stories.map(({ key }) => ({ key, top: 0 }));
    case "columns":
      return [
        ...(row.across === null ? [] : [{ key: row.across.story.key, top: 0 }]),
        ...inColumns(row.columns, 0, row.columnWidth, layout),
      ];
    case "main": {
      const measures = (layout.wide as NonNullable<LayoutOptions["wide"]>).main[row.page];
      const under = heightAcross(row, 1, measures, { ...layout, measureText: rememberingMeasure() });
      return [
        { key: row.story.key, top: 0 },
        ...inColumns(row.beside, 0, row.columnWidth, layout),
        ...(row.acrossUnder === null ? [] : [{ key: row.acrossUnder.story.key, top: under }]),
        ...inColumns(row.under, under, row.columnWidth, layout),
      ];
    }
    default:
      return [];
  }
}

/** An Edition's rows, and what they were laid out for. */
export type LaidOut = { rows: readonly LayoutRow[]; layout: LayoutOptions };

/**
 * What stands nearest the top of the screen when that is so many points down a row: a story, or the head of a Section.
 * Null where only the end of the paper follows.
 */
export function placeAt({ rows, layout }: LaidOut, index: number, down: number): string | null {
  for (const [offset, row] of rows.slice(index).entries()) {
    const [first, ...others] = anchorsIn(row, layout);
    if (first !== undefined) {
      const top = offset === 0 ? down : 0;
      return others.reduce(
        (best, other) => (Math.abs(other.top - top) < Math.abs(best.top - top) ? other : best),
        first,
      ).key;
    }
  }
  return null;
}

/** Where a place stands when the same Edition is laid out for another width: the row, and how many points down it. */
export function findPlace({ rows, layout }: LaidOut, place: string): { index: number; down: number } | null {
  for (const [index, row] of rows.entries()) {
    const anchor = anchorsIn(row, layout).find(({ key }) => key === place);
    if (anchor !== undefined) {
      return { index, down: anchor.top };
    }
  }
  return null;
}
