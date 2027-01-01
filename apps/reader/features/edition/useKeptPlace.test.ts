import { describe, expect, it, jest } from "@jest/globals";
import type { FlashListRef } from "@shopify/flash-list";
import { layoutEdition, type LaidOut, type LayoutRow, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { paperSpacing, space, storyMeasures, wideMeasures } from "@slowpaper/ui";
import { act, renderHook } from "@testing-library/react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

import { useKeptPlace } from "./useKeptPlace";

const parsed = parseEditionBundle(fixture);
const topInset = 24;
const rowHeight = 700;
const windowHeight = 1000;

function paperIn(windowWidth: number, beside = 0): LaidOut {
  const { margin, columnGap } = paperSpacing(windowWidth);
  const layout = {
    width: windowWidth - beside - 2 * margin,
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

type Target = { index: number; animated: boolean; viewOffset: number };

/**
 * A list of equally tall rows, scrolled so far. Like the real one, it counts its first row from behind the status bar,
 * takes a moment to go somewhere, and can't go beyond its end.
 */
async function readingAt(windowWidth: number, scrollY: number, end = Infinity) {
  let y = scrollY;
  let missesBy = 0;
  let onItsWay = Promise.resolve();
  const scrollToIndex = jest.fn(async ({ index, viewOffset }: Target) => {
    y = Math.min(index * rowHeight + viewOffset + missesBy, end);
    missesBy = 0;
    await onItsWay;
  });
  const list = {
    current: {
      getFirstVisibleIndex: () => Math.floor(Math.max(y, 0) / rowHeight),
      getLayout: (index: number) => ({ x: 0, y: index * rowHeight, width: windowWidth, height: rowHeight }),
      getAbsoluteLastScrollOffset: () => y,
      getChildContainerDimensions: () => ({ width: windowWidth, height: end + windowHeight }),
      getWindowSize: () => ({ width: windowWidth, height: windowHeight }),
      scrollToIndex,
    } as unknown as FlashListRef<LayoutRow>,
  };
  const { result, rerender } = await renderHook(
    ({ width, beside }: { width: number; beside: number }) =>
      useKeptPlace(list, paperIn(width, beside), width, beside > 0 ? 0 : topInset),
    { initialProps: { width: windowWidth, beside: 0 } },
  );
  const scroll = (to: number, width: number): void => {
    y = to;
    result.current.onScroll({
      nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width, height: windowHeight } },
    } as NativeSyntheticEvent<NativeScrollEvent>);
  };
  scroll(scrollY, windowWidth);
  return {
    scrollToIndex,
    scroll,
    letGo: () => result.current.letGo(),
    /** The window's new width, and the room beside the camera if that is known already. */
    turnTo: (width: number, beside = 0) => act(async () => rerender({ width, beside })),
    /** Keeps the list on its way until the returned function is called. */
    holdTheList: () => {
      let land = (): void => undefined;
      onItsWay = new Promise((resolve) => {
        land = resolve;
      });
      return () => act(async () => land());
    },
    missNextBy: (points: number) => {
      missesBy = points;
    },
  };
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

  it("goes back once more when an iPhone learns of the room beside its camera after the turn", async () => {
    const { scrollToIndex, scroll, turnTo } = await readingAt(402, indexOf(402, isNewsHead) * rowHeight - topInset);
    const onItsSide = paperIn(874, 124).rows.findIndex(isNewsHead);
    for (let turn = 1; turn <= 3; turn += 1) {
      await turnTo(874);
      await turnTo(874, 124);
      expect(scrollToIndex).toHaveBeenLastCalledWith({ index: onItsSide, animated: false, viewOffset: 0 });
      scroll(onItsSide * rowHeight, 874);
      await turnTo(402, 124);
      await turnTo(402);
      const upright = indexOf(402, isNewsHead);
      expect(scrollToIndex).toHaveBeenLastCalledWith({ index: upright, animated: false, viewOffset: -topInset });
      scroll(upright * rowHeight - topInset, 402);
    }
  });

  it("keeps the same place when the paper changes again before the list is there", async () => {
    const news = indexOf(402, isNewsHead);
    const { scrollToIndex, scroll, holdTheList, turnTo } = await readingAt(402, news * rowHeight - topInset);
    const land = holdTheList();
    await turnTo(874);
    scroll(rowHeight, 874);
    await turnTo(874, 124);
    await land();
    expect(scrollToIndex).toHaveBeenCalledTimes(2);
    expect(scrollToIndex.mock.lastCall?.[0].index).toBe(paperIn(874, 124).rows.findIndex(isNewsHead));
  });

  it("tries again when rows that changed on the way made the list miss", async () => {
    const { scrollToIndex, turnTo, missNextBy } = await readingAt(402, indexOf(402, isNewsHead) * rowHeight - topInset);
    missNextBy(135);
    await turnTo(1210);
    expect(scrollToIndex).toHaveBeenCalledTimes(2);
  });

  it("doesn't pull back a reader who starts scrolling before the list is there", async () => {
    const news = indexOf(402, isNewsHead);
    const { scrollToIndex, scroll, letGo, holdTheList, turnTo } = await readingAt(402, news * rowHeight - topInset);
    const land = holdTheList();
    await turnTo(1210);
    letGo();
    scroll(rowHeight - topInset, 1210);
    await land();
    expect(scrollToIndex).toHaveBeenCalledTimes(1);
    await turnTo(402);
    expect(scrollToIndex.mock.lastCall?.[0].index).not.toBe(news);
  });

  it("still knows the place when the reader touches the paper after it landed", async () => {
    const news = indexOf(402, isNewsHead);
    const { scrollToIndex, letGo, turnTo } = await readingAt(402, news * rowHeight - topInset);
    await turnTo(1210);
    letGo();
    await turnTo(402);
    expect(scrollToIndex.mock.lastCall?.[0].index).toBe(news);
  });

  it("keeps a place that the end of the paper holds away from the top, without trying again and again", async () => {
    const news = indexOf(402, isNewsHead);
    const { scrollToIndex, turnTo } = await readingAt(402, news * rowHeight - topInset, news * rowHeight - 400);
    for (const [turn, width] of [420, 402, 420].entries()) {
      await turnTo(width);
      expect(scrollToIndex).toHaveBeenCalledTimes(turn + 1);
      expect(scrollToIndex.mock.lastCall?.[0].index).toBe(indexOf(width, isNewsHead));
    }
  });

  it("does not move the paper when only its margins change", async () => {
    const { scrollToIndex, turnTo } = await readingAt(402, indexOf(402, isNewsHead) * rowHeight - topInset);
    await turnTo(402, 20);
    expect(scrollToIndex).not.toHaveBeenCalled();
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
