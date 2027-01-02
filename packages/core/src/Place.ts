import { type ColumnStory, columnHeight } from "./Columns.ts";
import type { LayoutOptions, LayoutRow, WideRow } from "./Layout.ts";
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

/** About how tall a row of stories is, where rows stand under each other beside the reader's own column. */
function heightOfRow(row: WideRow, layout: LayoutOptions): number {
  const measured = { ...layout, measureText: rememberingMeasure() };
  const tallest = (columns: ColumnStory[][], columnWidth: number): number =>
    Math.max(0, ...columns.map((column) => columnHeight(column, { ...measured, columnWidth })));
  const { main } = layout.wide as NonNullable<LayoutOptions["wide"]>;
  switch (row.kind) {
    case "main": {
      const { acrossUnder, columnWidth } = row;
      const under =
        acrossUnder === null
          ? tallest(row.under, columnWidth)
          : heightAcross(acrossUnder, 1, layout.measures.across, measured);
      return Math.max(heightAcross(row, 1, main[row.page], measured) + under, tallest(row.beside, columnWidth));
    }
    case "columns":
      return tallest(row.columns, row.columnWidth);
    case "across":
      return heightAcross(row, 1, layout.measures.across, measured);
  }
}

/** Rows under each other, which start so far down. */
function inRows([row, ...others]: WideRow[], top: number, layout: LayoutOptions): Anchor[] {
  return row === undefined
    ? []
    : [
        ...anchorsIn(row, layout).map((anchor) => ({ ...anchor, top: top + anchor.top })),
        ...inRows(others, top + heightOfRow(row, layout), layout),
      ];
}

function anchorsIn(row: LayoutRow, layout: LayoutOptions): Anchor[] {
  switch (row.kind) {
    case "sectionHead":
    case "crossword":
    case "sudoku":
    case "codeword":
    case "wordSearch":
    case "didYouKnow":
    case "parkedLink":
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
    case "frontWithSide":
      // How long the reader's day is isn't known here, so what stands under it counts from the top of the column.
      return [
        ...inRows(row.rows, 0, layout),
        ...(row.side.story === null ? [] : [{ key: row.side.story.key, top: 0 }]),
        ...row.side.parked.map(({ url }) => ({ key: `parked:${url}`, top: 0 })),
      ];
    default:
      return [];
  }
}

/** An Edition's rows, and what they were laid out for. */
export type LaidOut = { rows: readonly LayoutRow[]; layout: LayoutOptions };

/** A row on the screen, and how far down the screen it starts, in points: less than nothing when its top is out of view. */
export type RowInView = { index: number; top: number };

/** What starts nearest the top of the screen: a story, or the head of a Section. Null when these rows hold neither. */
export function placeAt({ rows, layout }: LaidOut, inView: readonly RowInView[]): string | null {
  let nearest: { key: string; away: number } | null = null;
  for (const { index, top } of inView) {
    for (const anchor of anchorsIn(rows[index] as LayoutRow, layout)) {
      const away = Math.abs(top + anchor.top);
      if (nearest === null || away < nearest.away) {
        nearest = { key: anchor.key, away };
      }
    }
  }
  return nearest?.key ?? null;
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
