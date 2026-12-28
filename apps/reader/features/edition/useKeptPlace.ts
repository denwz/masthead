import { findPlace, type LaidOut, type LayoutRow, placeAt, type RowInView } from "@slowpaper/core";
import type { FlashListRef } from "@shopify/flash-list";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** The paper the reader is in, and the rows at the top of their screen, measured from under the status bar. */
type Scrolled = { paper: LaidOut; inView: RowInView[] };

/** How many rows are looked at: a Section can open under the last row of the one before, and some rows hold no story. */
const rowsLookedAt = 4;

/** The list has landed when it is this close to where it was sent, in points. It gets a few tries: rows change on the way. */
const landing = 1;
const triesToLand = 4;

/** The reader has scrolled on when the place they were taken back to has moved this far, in points. */
const scrolledOn = 40;

/** The place a turn took the reader back to, and how far down the screen it came to stand: null while on its way there. */
type Kept = { place: string; top: number | null };

export type KeptPlace = {
  /** What the list calls while it scrolls. */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Ends a way back that is still going on: the reader scrolls or goes somewhere, and mustn't be pulled back. */
  letGo: () => void;
};

/** Whether the list is as far down as it goes, so that trying again can't bring a place nearer. */
function isAtEnd(list: FlashListRef<LayoutRow>): boolean {
  const end = list.getChildContainerDimensions().height - list.getWindowSize().height;
  return list.getAbsoluteLastScrollOffset() >= end - landing;
}

/** How far down the screen a place stands, in points. Null when its row is not among those at the top. */
function topOf({ paper, inView }: Scrolled, place: string): number | null {
  const found = findPlace(paper, place);
  const row = inView.find(({ index }) => index === found?.index);
  return found === null || row === undefined ? null : row.top + found.down;
}

/**
 * Keeps the reader's place when the device is turned or the window gets another width: the rows change then, and the
 * story at the top of the screen goes back there (docs/specs/019-one-wide-page.md, item 8). After a turn the reader is
 * still at the same story, until they scroll on.
 */
export function useKeptPlace(
  list: RefObject<FlashListRef<LayoutRow> | null>,
  paper: LaidOut,
  windowWidth: number,
  topInset: number,
): KeptPlace {
  const scrolled = useRef<Scrolled | null>(null);
  const kept = useRef<Kept | null>(null);
  const width = useRef(windowWidth);

  const look = (scrollY: number): Scrolled => {
    const first = list.current?.getFirstVisibleIndex() ?? 0;
    const inView = paper.rows.slice(first, first + rowsLookedAt).flatMap((_, offset): RowInView[] => {
      const row = list.current?.getLayout(first + offset);
      return row === undefined ? [] : [{ index: first + offset, top: row.y - scrollY - topInset }];
    });
    return { paper, inView };
  };

  const goBackTo = async (place: string): Promise<void> => {
    const going: Kept = { place, top: null };
    kept.current = going;
    const found = findPlace(paper, place);
    for (let tries = 0; tries < triesToLand && found !== null && list.current !== null; tries += 1) {
      await list.current.scrollToIndex({ index: found.index, animated: false, viewOffset: found.down - topInset });
      if (kept.current !== going || list.current === null) {
        return;
      }
      scrolled.current = look(list.current.getAbsoluteLastScrollOffset());
      const top = topOf(scrolled.current, place);
      if ((top !== null && Math.abs(top) <= landing) || isAtEnd(list.current)) {
        break;
      }
    }
    // At the end of the paper the list can't bring a place to the top: what counts is where it came to stand.
    going.top = scrolled.current === null ? null : (topOf(scrolled.current, place) ?? 0);
  };

  const onPaperChange = useEffectEvent((isTurn: boolean) => {
    const at = scrolled.current;
    if (at === null) {
      return;
    }
    const before = kept.current;
    const top = before === null ? null : topOf(at, before.place);
    const isStillThere =
      before !== null && (before.top === null || (top !== null && Math.abs(top - before.top) < scrolledOn));
    const place = isStillThere ? before.place : isTurn ? placeAt(at.paper, at.inView) : null;
    if (place !== null) {
      void goBackTo(place);
    }
  });
  // An iPhone turns in two steps: the window gets its new width first, and then the room beside the camera is known,
  // which lays the paper out once more.
  useEffect(() => {
    const isTurn = width.current !== windowWidth;
    width.current = windowWidth;
    onPaperChange(isTurn);
  }, [windowWidth, paper.layout.width, topInset]);

  const isOnItsWay = (): boolean => kept.current !== null && kept.current.top === null;

  const onScroll: KeptPlace["onScroll"] = ({ nativeEvent: { contentOffset, layoutMeasurement } }) => {
    // While the window changes, the list reports where the old rows ended up in the new width.
    const isChanging = Math.abs(layoutMeasurement.width - windowWidth) > 1;
    if (isChanging || isOnItsWay() || list.current === null) {
      return;
    }
    // At the top of the paper there is nothing to keep: its first page opens at its top in any width.
    scrolled.current = contentOffset.y <= 0 ? null : look(contentOffset.y);
  };

  const letGo = (): void => {
    if (isOnItsWay()) {
      kept.current = null;
    }
  };

  return { onScroll, letGo };
}
