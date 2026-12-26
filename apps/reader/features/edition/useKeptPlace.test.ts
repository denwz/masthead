import { describe, expect, it, jest } from "@jest/globals";
import type { FlashListRef } from "@shopify/flash-list";
import { layoutEdition, type LaidOut, type LayoutRow, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { paperSpacing, space, storyMeasures, wideMeasures } from "@slowpaper/ui";
import { renderHook } from "@testing-library/react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

import { useKeptPlace } from "./useKeptPlace";

const parsed = parseEditionBundle(fixture);
const topInset = 24;
const rowHeight = 700;

function paperIn(windowWidth: number): LaidOut {
  const { margin, columnGap } = paperSpacing(windowWidth);
  const layout = {
    width: windowWidth - 2 * margin,
    columnGap,
    fontScale: 1,
    smallPicture: { width: 128, aboveFrom: 1.5 },
    measures: storyMeasures,
    ...(windowWidth >= 600 && { wide: wideMeasures }),
  };
  if (!parsed.ok) {
    throw new Error("The fixture is not an Edition");
  }
  return { rows: layoutEdition(parsed.bundle, layout), layout };
}

/** A list of equally tall rows, scrolled so far. Like the real one, it counts its first row from behind the status bar. */
async function readingAt(windowWidth: number, scrollY: number) {
  let first = 0;
  const scrollToIndex = jest.fn(async (_: { index: number; animated: boolean; viewOffset: number }) => undefined);
  const list = {
    current: {
      getFirstVisibleIndex: () => first,
      getLayout: (index: number) => ({ x: 0, y: index * rowHeight, width: windowWidth, height: rowHeight }),
      scrollToIndex,
    } as unknown as FlashListRef<LayoutRow>,
  };
  const { result, rerender } = await renderHook(
    ({ width }: { width: number }) => useKeptPlace(list, paperIn(width), width, topInset),
    { initialProps: { width: windowWidth } },
  );
  const scroll = (y: number, width: number): void => {
    first = Math.floor(y / rowHeight);
    result.current({
      nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width, height: 1000 } },
    } as NativeSyntheticEvent<NativeScrollEvent>);
  };
  scroll(scrollY, windowWidth);
  return { scrollToIndex, scroll, turnTo: (width: number) => rerender({ width }) };
}

function indexOf(windowWidth: number, matches: (row: LayoutRow) => boolean): number {
  return paperIn(windowWidth).rows.findIndex(matches);
}

const isNewsHead = (row: LayoutRow): boolean => row.kind === "sectionHead" && row.sectionId === "news";

describe("useKeptPlace", () => {
  it("brings the reader back to the Section they were at when the iPad is turned", async () => {
    const { scrollToIndex, turnTo } = await readingAt(402, indexOf(402, isNewsHead) * rowHeight - topInset);
    await turnTo(1210);
    expect(scrollToIndex).toHaveBeenCalledTimes(1);
    expect(scrollToIndex).toHaveBeenCalledWith({
      index: indexOf(1210, isNewsHead),
      animated: false,
      viewOffset: -topInset,
    });
  });

  it("stays with the same story through several turns, until the reader scrolls on", async () => {
    const page = indexOf(834, (row) => row.kind === "main" && row.page === "section");
    const { scrollToIndex, scroll, turnTo } = await readingAt(834, page * rowHeight + 200);
    await turnTo(402);
    const [narrow] = scrollToIndex.mock.calls[0] ?? [];
    scroll((narrow?.index ?? 0) * rowHeight + (narrow?.viewOffset ?? 0) + 10, 402);
    await turnTo(834);
    const [back] = scrollToIndex.mock.calls[1] ?? [];
    expect(back?.index).toBe(page);
    scroll(indexOf(834, isNewsHead) * rowHeight - topInset, 834);
    await turnTo(402);
    expect(scrollToIndex.mock.calls[2]?.[0].index).toBe(indexOf(402, isNewsHead));
  });

  it("stays at a Section opened from the index, which leaves a little room above its head", async () => {
    const opened = (width: number): number => indexOf(width, isNewsHead) * rowHeight - topInset - space.m;
    const { scrollToIndex, scroll, turnTo } = await readingAt(834, opened(834));
    const head = (width: number) => ({ index: indexOf(width, isNewsHead), animated: false, viewOffset: -topInset });
    for (const [turn, width] of [1210, 834, 1210].entries()) {
      await turnTo(width);
      expect(scrollToIndex).toHaveBeenNthCalledWith(turn + 1, head(width));
      scroll(indexOf(width, isNewsHead) * rowHeight - topInset, width);
    }
  });

  it("leaves the paper at its top when the reader was there", async () => {
    const { scrollToIndex, turnTo } = await readingAt(834, 0);
    await turnTo(1210);
    expect(scrollToIndex).not.toHaveBeenCalled();
  });

  it("ignores where the old rows end up while the window changes", async () => {
    const { scrollToIndex, scroll, turnTo } = await readingAt(402, indexOf(402, isNewsHead) * rowHeight - topInset);
    scroll(20 * rowHeight, 1210);
    await turnTo(1210);
    expect(scrollToIndex.mock.calls[0]?.[0].index).toBe(indexOf(1210, isNewsHead));
  });

  it("does nothing when only the paper changes", async () => {
    const { scrollToIndex, turnTo } = await readingAt(834, 3 * rowHeight);
    await turnTo(834);
    expect(scrollToIndex).not.toHaveBeenCalled();
  });
});
