import { findPlace, type LaidOut, type LayoutRow, placeAt, type RowInView } from "@slowpaper/core";
import type { FlashListRef } from "@shopify/flash-list";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** The paper the reader is in, and the rows at the top of their screen, measured from under the status bar. */
type Scrolled = { paper: LaidOut; inView: RowInView[] };

/** How many rows are looked at: a Section can open under the last row of the one before, and some rows hold no story. */
const rowsLookedAt = 4;

/** The list lands this close to where it was sent, in points, once it has measured the rows on the way. */
const landing = 40;

/** Whether the reader is still where the last turn took them back to. */
function isAt({ paper, inView }: Scrolled, place: string): boolean {
  const found = findPlace(paper, place);
  const row = inView.find(({ index }) => index === found?.index);
  return found !== null && row !== undefined && Math.abs(row.top + found.down) < landing;
}

/**
 * Keeps the reader's place when the device is turned or the window gets another width: the rows change then, and the
 * story at the top of the screen goes back there (docs/specs/019-one-wide-page.md, item 8). After a turn the reader is
 * still at the same story, until they scroll on. Returns what the list calls while it scrolls.
 */
export function useKeptPlace(
  list: RefObject<FlashListRef<LayoutRow> | null>,
  paper: LaidOut,
  windowWidth: number,
  topInset: number,
): (event: NativeSyntheticEvent<NativeScrollEvent>) => void {
  const scrolled = useRef<Scrolled | null>(null);
  const returnedTo = useRef<string | null>(null);
  const width = useRef(windowWidth);

  const goBack = useEffectEvent(() => {
    const at = scrolled.current;
    const before = returnedTo.current;
    const place = at === null ? null : before !== null && isAt(at, before) ? before : placeAt(at.paper, at.inView);
    const found = place === null ? null : findPlace(paper, place);
    if (found !== null) {
      returnedTo.current = place;
      void list.current?.scrollToIndex({ index: found.index, animated: false, viewOffset: found.down - topInset });
    }
  });
  useEffect(() => {
    if (width.current !== windowWidth) {
      width.current = windowWidth;
      goBack();
    }
  }, [windowWidth]);

  return ({ nativeEvent: { contentOffset, layoutMeasurement } }) => {
    const shown = list.current;
    // While the window changes, the list reports where the old rows ended up in the new width.
    if (Math.abs(layoutMeasurement.width - windowWidth) > 1 || shown === null) {
      return;
    }
    const first = shown.getFirstVisibleIndex();
    const inView = paper.rows.slice(first, first + rowsLookedAt).flatMap((_, offset): RowInView[] => {
      const row = shown.getLayout(first + offset);
      return row === undefined ? [] : [{ index: first + offset, top: row.y - contentOffset.y - topInset }];
    });
    // At the top of the paper there is nothing to keep: its first page opens at its top in any width.
    scrolled.current = contentOffset.y <= 0 ? null : { paper, inView };
  };
}
