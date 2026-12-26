import { findPlace, type LaidOut, type LayoutRow, placeAt } from "@slowpaper/core";
import type { FlashListRef } from "@shopify/flash-list";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** How far the reader has scrolled: which row stands at the top of the screen, and how much of it is past. */
type Scrolled = { paper: LaidOut; index: number; down: number };

/** Where the last turn took the reader back to. */
type Returned = { place: string; index: number; down: number };

/** The list lands this close to where it was sent, in points, once it has measured the rows on the way. */
const landing = 40;

/** What the reader is at. After a turn that is still the same story, until they scroll on. */
function placeOf({ paper, index, down }: Scrolled, returned: Returned | null): string | null {
  return returned !== null && returned.index === index && Math.abs(returned.down - down) < landing
    ? returned.place
    : placeAt(paper, index, down);
}

/**
 * Keeps the reader's place when the device is turned or the window gets another width: the rows change then, and the
 * story at the top of the screen goes back there (docs/specs/019-one-wide-page.md, item 8). Returns what the list calls
 * while it scrolls.
 */
export function useKeptPlace(
  list: RefObject<FlashListRef<LayoutRow> | null>,
  paper: LaidOut,
  windowWidth: number,
  topInset: number,
): (event: NativeSyntheticEvent<NativeScrollEvent>) => void {
  const scrolled = useRef<Scrolled | null>(null);
  const width = useRef(windowWidth);

  const returned = useRef<Returned | null>(null);
  const goBack = useEffectEvent(() => {
    const place = scrolled.current === null ? null : placeOf(scrolled.current, returned.current);
    const found = place === null ? null : findPlace(paper, place);
    if (place !== null && found !== null) {
      returned.current = { place, ...found };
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
    // While the window changes, the list reports where the old rows ended up in the new width.
    if (Math.abs(layoutMeasurement.width - windowWidth) > 1 || list.current === null) {
      return;
    }
    const index = list.current.getFirstVisibleIndex();
    const row = list.current.getLayout(index);
    // At the top of the paper there is nothing to keep: its first page opens at its top in any width.
    scrolled.current =
      contentOffset.y <= 0 || row === undefined ? null : { paper, index, down: contentOffset.y + topInset - row.y };
  };
}
