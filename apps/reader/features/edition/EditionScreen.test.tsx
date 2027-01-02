import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, type AppStateStatus, StyleSheet, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  type EditionBundle,
  feedSourceId,
  findStarterPaper,
  ownPaperId,
  type PaperEdit,
  park,
  waitingLinks,
} from "@slowpaper/core";
import { articleMeasure, columnGap, paperMeasure, resolveTypeRole, space } from "@slowpaper/ui";

import { router } from "../app-shell/Router";
import type * as StockFixture from "../back-page/StockFixture";
import { backPageInMemory } from "../back-page/BackPageFixture";
import { liftTapTiming, startTapTiming } from "../diagnostics/TapTimer";
import { deliveryTimeFrom, phoneTimezone } from "../delivery/DeliveryTime";
import { editingFrom } from "../edit/EditSession";
import { fileInMemory, storeInMemory } from "../parked/ParkedFixture";
import type { PhoneCalendar } from "../your-day/PhoneCalendar";
import { type WeatherDesk, weatherDeskFrom } from "../your-day/WeatherDesk";
import { weatherStoreFrom } from "../your-day/WeatherStore";
import { yourDayStoreFrom } from "../your-day/YourDayStore";
import type { ParkedStore } from "../parked/ParkedStore";
import { takeInShared } from "../parked/SharedPages";
import type { ReadPaper } from "../shelf/ChosenPaper";
import { type OwnPaperStore, ownPaperStoreFrom } from "../own/OwnPaperStore";
import { lastPrintedEdition } from "./CurrentEdition";
import { beingPrintedAfterMs, EditionScreen, endLinks } from "./EditionScreen";
import { morningNotification } from "../notification/MorningNotification";
import { fullTextOf } from "./FullTexts";
import { firstEditionFrom } from "./FirstEdition";
import { editionSource, type FetchedJson } from "./EditionSource";
import type { EditionDependencies } from "./OpenEdition";
import { imageUrlsOf } from "./PrefetchImages";
import { openTodaysEdition } from "./TodaysEdition";
import { notArrivedRetryMs } from "./useEdition";
import fixtureTexts from "./FullTextsFixture.json";

const largeTextWindow = { width: 402, height: 874, scale: 3, fontScale: 2 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: jest.fn() }));
const windowDimensions = useWindowDimensions as jest.MockedFunction<typeof useWindowDimensions>;

jest.mock("../delivery/DeliveryTimeFile", () => ({
  deliveryTimeFile: { readSync: () => null, write: async () => undefined },
}));

jest.mock("../did-you-know/Facts", () => {
  const { stockOf, textOfAsset } = jest.requireActual<typeof StockFixture>("../back-page/StockFixture");
  return { facts: stockOf(JSON.parse(textOfAsset("facts-en.txt"))) };
});
jest.mock("../codeword/Codewords", () => {
  const { stockOf, textOfAsset } = jest.requireActual<typeof StockFixture>("../back-page/StockFixture");
  return { firstCodewordDate: "2027-01-01", codewords: stockOf(JSON.parse(textOfAsset("codewords-en.txt"))) };
});
jest.mock("../sudoku/Sudokus", () => {
  const { stockOf, textOfAsset } = jest.requireActual<typeof StockFixture>("../back-page/StockFixture");
  return { firstSudokuDate: "2027-01-01", sudokus: stockOf(JSON.parse(textOfAsset("sudokus.txt"))) };
});
jest.mock("../back-page/BackPageFile", () => ({
  backPageFile: { readSync: () => null, write: async () => undefined },
}));

jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

jest.mock("../app-shell/Network", () => ({ deviceHasNetwork: async () => true }));

jest.mock("../your-day/YourDayFile", () => ({ yourDayFile: { readSync: () => null } }));
jest.mock("../your-day/WeatherFile", () => ({ weatherFile: { readSync: () => null } }));
jest.mock("../parked/ParkedFile", () => ({
  parkedFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

jest.mock("./FirstEditionFile", () => ({
  firstEditionFile: { readSync: () => JSON.stringify({ date: "2026-12-01" }), write: async () => undefined },
}));

jest.mock("../notification/MorningNotification", () => ({ morningNotification: { editionSettled: jest.fn() } }));

jest.mock("../app-shell/Router", () => {
  const { cloneElement, useSyncExternalStore } = jest.requireActual<typeof import("react")>("react");
  const router = { push: jest.fn() };
  const Link = ({
    href,
    onPress,
    children,
  }: {
    href: unknown;
    onPress?: (event: unknown) => void;
    children: React.ReactElement<{ onPress?: (event: unknown) => void }>;
  }): React.ReactElement => {
    mockStoryDrawn();
    return cloneElement(children, {
      onPress: (event) => {
        onPress?.(event);
        router.push(href);
      },
    });
  };
  Link.AppleZoom = ({ children }: { children: React.ReactNode }) => children;
  const subscribe = (listener: () => void): (() => void) => {
    mockFrontListeners.add(listener);
    return () => mockFrontListeners.delete(listener);
  };
  return { router, Link, useIsFocused: () => useSyncExternalStore(subscribe, () => mockIsInFront) };
});

jest.mock("../diagnostics/TapTimer", () => ({ startTapTiming: jest.fn(), liftTapTiming: jest.fn() }));

/** Called each time a story of the paper is drawn. */
const mockStoryDrawn = jest.fn();

/** Whether the Edition is the screen in front, rather than a story or a sheet over it. */
let mockIsInFront = true;
const mockFrontListeners = new Set<() => void>();

/** An iPhone 18 Pro's screen and safe area, so the paper strip over the status bar has a height. */
const phoneMetrics = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

/** An iPad's, on its side, where the paper is set in columns. */
const tabletMetrics = {
  frame: { x: 0, y: 0, width: 1210, height: 834 },
  insets: { top: 24, left: 0, right: 0, bottom: 20 },
};

const morningBrief = findStarterPaper("morning-brief") ?? starterPaperMissing();

function starterPaperMissing(): never {
  throw new Error("The Morning Brief is not a Starter Paper");
}

async function print(
  dependencies: () => EditionDependencies,
  own?: OwnPaperStore,
  paper: ReadPaper = morningBrief,
): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phoneMetrics}>
      <EditionScreen paper={paper} dependencies={dependencies} own={own} />
    </SafeAreaProvider>,
  );
}

const duringToday = Date.UTC(2026, 11, 14, 9, 0);
const dayMs = 24 * 60 * 60 * 1000;

function source(
  fetched: FetchedJson | (() => Promise<FetchedJson>),
  saved: string | null = null,
): () => EditionDependencies {
  const dependencies: EditionDependencies = {
    store: { read: async () => saved, write: async () => undefined },
    fetchEdition: typeof fetched === "function" ? fetched : async () => fetched,
    now: duringToday,
    clock: { deliveryTime: "06:30", timezone: "Europe/London" },
    log: () => undefined,
    note: () => undefined,
    earlierStore: { read: async () => null, write: async () => undefined },
    textsStore: { read: async () => null, write: async () => undefined },
    fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
    prefetch: async () => true,
  };
  return () => dependencies;
}

const today = source({ kind: "fetched", json: fixture });
const offlineWithNothing = source({ kind: "offline", cause: new TypeError("Network request failed") });

beforeEach(() => {
  AppState.currentState = "active";
  windowDimensions.mockReturnValue(largeTextWindow);
});

describe("EditionScreen", () => {
  afterEach(async () => {
    jest.useRealTimers();
    // FlashList measures and re-renders after the last assertion; let that finish before the screen unmounts.
    await act(async () => {
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
    });
  });

  it("prints the masthead, the date, the page and the lead story", async () => {
    await print(today);
    expect(await screen.findByRole("header", { name: "The Morning Brief" })).toBeOnTheScreen();
    expect(screen.getByText("Monday, 14 December 2026")).toBeOnTheScreen();
    expect(screen.getByText("Page 1 of 5")).toBeOnTheScreen();
    expect(
      screen.getByRole("link", {
        name: "Coastal towns agree a shared plan to hold back winter storms. News. The Harbour Courier",
      }),
    ).toBeOnTheScreen();
  });

  it("opens the diagnostics screen on a long press of the masthead, in development builds", async () => {
    await print(today);
    await fireEvent(await screen.findByTestId("diagnostics-door"), "longPress");
    expect(router.push).toHaveBeenCalledWith("/diagnostics");
  });

  it("opens a story's Article view on the tap", async () => {
    await print(today);
    await fireEvent.press(screen.getByRole("link", { name: /^Coastal towns agree a shared plan/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/story/[key]", params: { key: "lead" } });
  });

  it("times a story from the finger landing on it, and from its lifting", async () => {
    await print(today);
    const story = screen.getByRole("link", { name: /^Coastal towns agree a shared plan/ });
    await fireEvent(story, "pressIn", { nativeEvent: { timestamp: 100 } });
    expect(startTapTiming).toHaveBeenLastCalledWith(100);
    await fireEvent.press(story, { nativeEvent: { timestamp: 170 } });
    expect(liftTapTiming).toHaveBeenLastCalledWith(170);
  });

  it.each([
    ["an iPhone", phoneMetrics, { ...largeTextWindow, fontScale: 1 }],
    ["an iPad", tabletMetrics, { width: 1210, height: 834, scale: 2, fontScale: 1 }],
  ])("draws no story of the paper again on %s when one opens over it", async (_device, metrics, window) => {
    windowDimensions.mockReturnValue(window);
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <EditionScreen paper={morningBrief} dependencies={today} />
      </SafeAreaProvider>,
    );
    await screen.findByRole("link", { name: /^Coastal towns agree a shared plan/ });
    // FlashList measures and draws in a few steps; what comes after is the tap's own work.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    expect(mockStoryDrawn).toHaveBeenCalled();
    mockStoryDrawn.mockClear();
    await act(async () => {
      mockIsInFront = false;
      mockFrontListeners.forEach((listener) => listener());
    });
    mockIsInFront = true;
    expect(mockStoryDrawn).not.toHaveBeenCalled();
  });

  it("shows only the masthead while the paper is on its way", async () => {
    await print(source(() => new Promise<FetchedJson>(() => undefined)));
    expect(screen.getByRole("header", { name: "The Morning Brief" })).toBeOnTheScreen();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  describe("while a paper of the reader's own is on its way", () => {
    const own = { id: ownPaperId, name: "My Morning Brief" };
    const onItsWay = source(() => new Promise<FetchedJson>(() => undefined));
    const printing = "Your paper is being printed.";

    async function ownPaper(...edits: PaperEdit[]): Promise<OwnPaperStore> {
      const store = ownPaperStoreFrom(
        { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
        () => undefined,
      );
      for (const edit of edits) {
        await store.edit(edit, morningBrief.id);
      }
      return store;
    }

    const addSite = {
      kind: "addFeed",
      sectionId: "news",
      feed: { url: "https://nos.nl/feed", name: "NOS", language: "nl" },
    } satisfies PaperEdit;

    it("says that it is being printed, once that takes a moment, when it has sites the reader added", async () => {
      jest.useFakeTimers();
      await print(onItsWay, await ownPaper(addSite), own);
      await act(() => jest.advanceTimersByTimeAsync(beingPrintedAfterMs - 1));
      expect(screen.queryByText(printing)).toBeNull();
      await act(() => jest.advanceTimersByTimeAsync(1));
      expect(screen.getByText(printing)).toBeOnTheScreen();
      expect(
        screen.getByText("The sites you added are sending their stories. It takes a few seconds."),
      ).toBeOnTheScreen();
    });

    it("stays only the masthead when every such site is left out, so none is asked", async () => {
      jest.useFakeTimers();
      const leaveOut: PaperEdit = { kind: "leaveOutSource", sourceId: feedSourceId(addSite.feed.url) };
      await print(onItsWay, await ownPaper(addSite, leaveOut), own);
      await act(() => jest.advanceTimersByTimeAsync(beingPrintedAfterMs));
      expect(screen.queryByText(printing)).toBeNull();
    });

    it("stays only the masthead without such sites, and for a Starter Paper", async () => {
      jest.useFakeTimers();
      await print(onItsWay, await ownPaper({ kind: "renamePaper", name: "Mine" }), own);
      await act(() => jest.advanceTimersByTimeAsync(beingPrintedAfterMs));
      expect(screen.queryByText(printing)).toBeNull();
      await screen.unmount();
      await print(onItsWay, await ownPaper(addSite));
      await act(() => jest.advanceTimersByTimeAsync(beingPrintedAfterMs));
      expect(screen.queryByText(printing)).toBeNull();
    });
  });

  it("carries the date of the paper on its way: yesterday's until the reader's delivery time", async () => {
    jest.useFakeTimers();
    const onItsWay = source(() => new Promise<FetchedJson>(() => undefined));
    jest.setSystemTime(new Date(2026, 11, 26, 6, 29));
    await print(onItsWay);
    expect(screen.getByText("Friday, 25 December 2026")).toBeOnTheScreen();
    await screen.unmount();
    jest.setSystemTime(new Date(2026, 11, 26, 6, 30));
    await print(onItsWay);
    expect(screen.getByText("Saturday, 26 December 2026")).toBeOnTheScreen();
  });

  it("takes the next paper's date when the delivery time passes while the reader is offline", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 26, 6, 29, 45));
    const offline = offlineWithNothing();
    const clock = { deliveryTime: "06:30", timezone: phoneTimezone() };
    await print(() => ({ ...offline, clock, now: Date.now() }));
    expect(await screen.findByText("Your paper hasn’t arrived.")).toBeOnTheScreen();
    expect(screen.getByText("Friday, 25 December 2026")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(notArrivedRetryMs));
    expect(screen.getByText("Saturday, 26 December 2026")).toBeOnTheScreen();
  });

  it("says the presses jammed when nothing can be shown, and tries again", async () => {
    const fetchEdition = jest.fn(async (): Promise<FetchedJson> => ({ kind: "failed", reason: "answered 503" }));
    await print(source(fetchEdition));
    expect(await screen.findByText("The presses jammed.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fetchEdition).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("The presses jammed.")).toBeOnTheScreen();
  });

  it("leads to About Slowpaper, with the way to write to the editor, when the presses jammed", async () => {
    await print(source({ kind: "failed", reason: "answered 503" }));
    await fireEvent.press(await screen.findByRole("link", { name: "About Slowpaper" }));
    expect(router.push).toHaveBeenCalledWith("/about");
  });

  it("says today's paper has not arrived when offline with nothing saved", async () => {
    await print(offlineWithNothing);
    expect(await screen.findByText("Your paper hasn’t arrived.")).toBeOnTheScreen();
  });

  it("brings today's paper in once the reader is back online, without being asked", async () => {
    jest.useFakeTimers();
    const answers: FetchedJson[] = [
      { kind: "offline", cause: new TypeError("Network request failed") },
      { kind: "fetched", json: fixture },
    ];
    await print(source(async () => answers.shift() ?? { kind: "fetched", json: fixture }));
    expect(await screen.findByText("Your paper hasn’t arrived.")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(notArrivedRetryMs));
    expect(await screen.findByText("Page 1 of 5")).toBeOnTheScreen();
  });

  it("takes the next paper's date when the reader tries again after the delivery time", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 26, 6, 29));
    const failing = source({ kind: "failed", reason: "answered 503" })();
    const clock = { deliveryTime: "06:30", timezone: phoneTimezone() };
    await print(() => ({ ...failing, clock, now: Date.now() }));
    expect(await screen.findByText("The presses jammed.")).toBeOnTheScreen();
    expect(screen.getByText("Friday, 25 December 2026")).toBeOnTheScreen();
    jest.setSystemTime(new Date(2026, 11, 26, 6, 31));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("The presses jammed.")).toBeOnTheScreen();
    expect(screen.getByText("Saturday, 26 December 2026")).toBeOnTheScreen();
  });

  it("shows a saved paper offline, with a line saying so", async () => {
    const yesterday = JSON.stringify({
      ...fixture,
      date: "2026-12-13",
      edition: {
        ...fixture.edition,
        cutoff: fixture.edition.cutoff - dayMs,
        nextDelivery: fixture.edition.cutoff,
      },
    });
    await print(source({ kind: "offline", cause: new TypeError("Network request failed") }, yesterday));
    expect(await screen.findByText("You’re offline. This is the paper for Sunday, 13 December.")).toBeOnTheScreen();
  });

  it("doesn't greet from a saved paper of the day before, also when no line above says which day it is", async () => {
    const saved = JSON.stringify(fixture);
    const nextMorning = { ...source({ kind: "fetched", json: fixture }, saved)(), now: Date.UTC(2026, 11, 15, 6, 0) };
    await print(() => nextMorning);
    expect(await screen.findByText("Monday, 14 December 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/running late|offline/)).toBeNull();
    expect(screen.queryByText(/stories today/)).toBeNull();
  });

  it("opens with a greeting and what the paper holds, and ends the Front Page with the day in small", async () => {
    await print(today);
    expect(await screen.findByText(/^Good morning\. Twenty-three stories today, about \w+ minutes/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "The day in small" })).toBeOnTheScreen();
    expect(screen.getByText("The moon is three days short of its first quarter.")).toBeOnTheScreen();
    expect(screen.getByText("Day 348 of the year. Seventeen to go.")).toBeOnTheScreen();
  });

  it("prints the crossword, the sudoku and the fact before the end of a Saturday's paper, until the reader leaves them out", async () => {
    const days = 19;
    const { cutoff, nextDelivery } = fixture.edition;
    const saturdays = {
      ...fixture,
      date: "2027-01-02",
      edition: { ...fixture.edition, cutoff: cutoff + days * dayMs, nextDelivery: nextDelivery + days * dayMs },
    };
    const backPage = backPageInMemory();
    const deps = { ...source({ kind: "fetched", json: saturdays })(), now: duringToday + days * dayMs };
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen paper={morningBrief} dependencies={() => deps} backPage={backPage} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "The Saturday crossword" })).toBeOnTheScreen();
    const page = JSON.stringify(screen.toJSON());
    expect(page.indexOf("The Saturday crossword")).toBeLessThan(page.indexOf("Each row, column and block"));
    expect(page.indexOf("Each row, column and block")).toBeLessThan(page.indexOf("Did you know"));
    expect(page.indexOf("Did you know")).toBeLessThan(page.indexOf("That’s the paper for Saturday"));
    await act(() => backPage.turn("crossword", false));
    expect(screen.queryByText("The Saturday crossword")).toBeNull();
    expect(screen.getByRole("header", { name: "Sudoku" })).toBeOnTheScreen();
    await act(() => backPage.turn("sudoku", false));
    expect(screen.queryByText("Sudoku")).toBeNull();
    expect(screen.queryByText("Codeword")).toBeNull();
    await act(() => backPage.turn("codeword", true));
    expect(screen.getByRole("header", { name: "Codeword" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Did you know" })).toBeOnTheScreen();
    await act(() => backPage.turn("didYouKnow", false));
    expect(screen.queryByText("Did you know")).toBeNull();
    expect(screen.getByText("That’s the paper for Saturday, 2 January.")).toBeOnTheScreen();
  });

  it("prints Saturday's crossword, sudoku and fact in a paper made early on Saturday, before the day's own is due", async () => {
    const days = 18;
    const { cutoff, nextDelivery } = fixture.edition;
    const early = {
      ...fixture,
      date: "2027-01-01",
      printedOn: "2027-01-02",
      edition: { ...fixture.edition, cutoff: cutoff + days * dayMs, nextDelivery: nextDelivery + days * dayMs },
    };
    const backPage = backPageInMemory();
    const deps = { ...source({ kind: "fetched", json: early })(), now: duringToday + days * dayMs };
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen paper={morningBrief} dependencies={() => deps} backPage={backPage} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "The Saturday crossword" })).toBeOnTheScreen();
    expect(Object.values(backPage.current().facts)).toEqual(["2027-01-02"]);
    for (const button of screen.getAllByRole("button", { name: "Show the answers" })) {
      await fireEvent.press(button);
    }
    const { crossword, sudoku } = backPage.current().filled;
    expect([crossword?.date, sudoku?.date]).toEqual(["2027-01-02", "2027-01-02"]);
  });

  it("prints the sudoku and the fact, and no crossword, on another day", async () => {
    await print(today);
    expect(await screen.findByText("That’s the paper for Monday, 14 December.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Sudoku" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Did you know" })).toBeOnTheScreen();
    expect(screen.queryByText("The Saturday crossword")).toBeNull();
  });

  it("says today's paper is late above yesterday's, and brings today's in when it is published", async () => {
    jest.useFakeTimers();
    const yesterday = {
      ...fixture,
      date: "2026-12-13",
      edition: {
        ...fixture.edition,
        cutoff: fixture.edition.cutoff - 86_400_000,
        nextDelivery: fixture.edition.cutoff,
      },
    };
    const answers: FetchedJson[] = [{ kind: "fetched", json: yesterday }];
    await print(source(async () => answers.shift() ?? { kind: "fetched", json: fixture }));
    expect(
      await screen.findByText("Your paper is running late. This is the paper for Sunday, 13 December."),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/stories today/)).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(notArrivedRetryMs));
    await waitFor(() => expect(screen.queryByText(/running late/)).toBeNull());
    expect(screen.getByText(/stories today/)).toBeOnTheScreen();
    expect(screen.getByText("Monday, 14 December 2026")).toBeOnTheScreen();
  });

  it("opens today's paper in place of yesterday's when the reader taps the morning notification", async () => {
    const todays = {
      ...fixture,
      date: "2026-12-15",
      edition: { ...fixture.edition, cutoff: fixture.edition.cutoff + dayMs },
    };
    const deps = { ...source({ kind: "fetched", json: fixture })() };
    await print(() => deps);
    expect(await screen.findByText("Monday, 14 December 2026")).toBeOnTheScreen();
    deps.now = duringToday + dayMs;
    deps.fetchEdition = async () => ({ kind: "fetched", json: todays });
    await act(() => openTodaysEdition());
    expect(await screen.findByText("Tuesday, 15 December 2026")).toBeOnTheScreen();
    expect(screen.queryByText("Monday, 14 December 2026")).toBeNull();
  });

  it("lets the notifications be set only once the Edition, or the message in its place, is on screen", async () => {
    const settled = jest.mocked(morningNotification as NonNullable<typeof morningNotification>).editionSettled;
    settled.mockClear();
    await print(source(() => new Promise<FetchedJson>(() => undefined)));
    expect(settled).not.toHaveBeenCalled();
    await screen.unmount();
    await print(today);
    await screen.findByText("Monday, 14 December 2026");
    expect(settled).toHaveBeenCalled();
    settled.mockClear();
    await screen.unmount();
    await print(offlineWithNothing);
    await waitFor(() => expect(settled).toHaveBeenCalled());
  });

  it("prints a day with two stories on the Front Page alone, and names once the Sections that got nothing", async () => {
    const [lead, second] = fixture.edition.frontPage;
    const thin = {
      ...fixture,
      edition: {
        ...fixture.edition,
        frontPage: [lead, second],
        sections: fixture.edition.sections.map((section) => ({ ...section, items: [] })),
        storyCount: 2,
      },
    };
    await print(source({ kind: "fetched", json: thin }));
    expect(await screen.findByText("Nothing today for Technology, Sport or Culture.")).toBeOnTheScreen();
    expect(screen.queryByText("In this edition")).toBeNull();
    expect(screen.queryByText(/^Page /)).toBeNull();
    expect(screen.queryByRole("header", { name: /^(News|World|Technology|Sport|Culture)$/ })).toBeNull();
  });

  it("prints a Section's second story as large without a picture and a summary as with them", async () => {
    const [news] = fixture.edition.sections;
    const [first, , , bare] = news?.items ?? [];
    const section = {
      ...fixture,
      edition: {
        ...fixture.edition,
        frontPage: [],
        sections: fixture.edition.sections.map((entry) => ({
          ...entry,
          items: entry.sectionId === "news" ? [first, bare] : [],
        })),
        storyCount: 2,
      },
    };
    await print(source({ kind: "fetched", json: section }));
    const headline = await screen.findByText("Ferry timetable changes for the holidays");
    expect(StyleSheet.flatten(headline.props.style)).toMatchObject(resolveTypeRole("headline").style);
  });

  /** The width of the column a story stands in, and the type role of its headline. */
  async function columnOf(headline: string): Promise<{ width: unknown; fontSize: unknown }> {
    const text = await screen.findByText(headline);
    let view = text.parent;
    while (view !== null && StyleSheet.flatten(view.props.style)?.width === undefined) {
      view = view.parent;
    }
    return {
      width: StyleSheet.flatten(view?.props.style).width,
      fontSize: StyleSheet.flatten(text.props.style).fontSize,
    };
  }

  it("runs the stories under the main one in two columns on a phone", async () => {
    windowDimensions.mockReturnValue({ ...largeTextWindow, fontScale: 1 });
    await print(today);
    expect(await columnOf("A town library now lends out soldering irons")).toEqual({
      width: (402 - 2 * space.l - columnGap) / 2,
      fontSize: resolveTypeRole("headlineColumn").style.fontSize,
    });
    expect(screen.queryByText("In brief")).toBeNull();
  });

  describe("on a wide page", () => {
    const columnStory = "A town library now lends out soldering irons";

    function openWindow(width: number, height: number, fontScale = 1): void {
      windowDimensions.mockReturnValue({ width, height, scale: 2, fontScale });
    }

    it.each([
      [834, (834 - 2 * 28 - 2 * 22) / 3],
      [1210, (1210 - 2 * 32 - 3 * 22) / 4],
      [1600, (paperMeasure - 2 * 32 - 3 * 22) / 4],
    ])("in a window of %d points sets its columns on the paper, up to its widest", async (width, columnWidth) => {
      openWindow(width, 1000);
      await print(today);
      const column = await columnOf(columnStory);
      expect(column.width).toBe(Math.floor(columnWidth));
      expect(column.fontSize).toBe(resolveTypeRole("headlineColumn").style.fontSize);
    });

    it("says what the paper holds in its masthead, on the day itself", async () => {
      openWindow(834, 1210);
      await print(today);
      expect(await screen.findAllByText(/^Good morning\. Twenty-three stories today/)).toHaveLength(1);
    });

    it("doesn't greet from a saved paper of the day before", async () => {
      openWindow(834, 1210);
      const nextMorning = { ...source({ kind: "offline", cause: null }, JSON.stringify(fixture))() };
      await print(() => ({ ...nextMorning, now: Date.UTC(2026, 11, 15, 6, 0) }));
      expect(await screen.findByText("Monday, 14 December 2026")).toBeOnTheScreen();
      expect(screen.queryByText(/stories today/)).toBeNull();
    });

    it("gives long Section names the room to stay whole in the index", async () => {
      openWindow(834, 1210);
      const names = ["Entertainment", "Communications"];
      const sections = fixture.paper.sections.map((section, index) => ({
        ...section,
        name: names[index] ?? section.name,
      }));
      await print(source({ kind: "fetched", json: { ...fixture, paper: { ...fixture.paper, sections } } }));
      const entry = await screen.findByRole("link", { name: /^Communications\. / });
      expect(StyleSheet.flatten(entry.props.style).width).toBeGreaterThan(130);
    });

    it("lets VoiceOver read the whole index before the day in small", async () => {
      openWindow(1210, 834);
      await print(today);
      const index = (await screen.findByText("In this edition")).parent?.parent;
      const days = screen.getByText("The day in small").parent?.parent?.parent;
      expect([index, days].map((part) => part?.props.collapsable)).toEqual([false, false]);
    });

    it("sets one column at the largest text, as on a phone", async () => {
      openWindow(834, 1210, 3.1);
      await print(today);
      const headline = await screen.findByText(columnStory);
      expect(StyleSheet.flatten(headline.props.style).fontFamily).toBe(resolveTypeRole("headline").style.fontFamily);
    });

    it("leaves room between the line about a saved paper and the rule of the main story", async () => {
      openWindow(834, 1210);
      const yesterday = JSON.stringify({
        ...fixture,
        date: "2026-12-13",
        edition: { ...fixture.edition, nextDelivery: fixture.edition.cutoff },
      });
      await print(source({ kind: "offline", cause: null }, yesterday));
      expect(await screen.findByText(/^You’re offline\./)).toHaveStyle({ marginBottom: space.m });
    });

    it("keeps its messages to a reading width under the wide masthead", async () => {
      openWindow(1210, 834);
      await print(offlineWithNothing);
      const { width } = await columnOf("Your paper hasn’t arrived.");
      expect(width).toBe("100%");
      let view = screen.getByText("Your paper hasn’t arrived.").parent;
      while (view !== null && StyleSheet.flatten(view.props.style)?.maxWidth === undefined) {
        view = view.parent;
      }
      expect(StyleSheet.flatten(view?.props.style).maxWidth).toBe(articleMeasure);
    });
  });

  it("prints a story in brief without its picture", async () => {
    const [news] = fixture.edition.sections;
    const [pictured] = news?.items ?? [];
    const items = Array.from({ length: 6 }, (_, index) => ({ ...pictured, storyKey: `news-${index + 1}` }));
    const section = {
      ...fixture,
      edition: {
        ...fixture.edition,
        frontPage: [],
        sections: fixture.edition.sections.map((entry) => ({
          ...entry,
          items: entry.sectionId === "news" ? items : [],
        })),
        storyCount: 6,
      },
    };
    await print(source({ kind: "fetched", json: section }));
    expect(await screen.findByText("In brief")).toBeOnTheScreen();
    expect(screen.getAllByRole("link", { name: /^Night buses/ })).toHaveLength(6);
    const pictures = JSON.stringify(screen.toJSON()).split(pictured?.article.imageUrl ?? "no picture").length - 1;
    expect(pictures).toBe(4);
  });

  it("prints a quiet day as the masthead, a quiet line and the end", async () => {
    const quiet = {
      ...fixture,
      sources: {},
      edition: { ...fixture.edition, frontPage: [], sections: [], storyCount: 0 },
    };
    await print(source({ kind: "fetched", json: quiet }));
    expect(await screen.findByText("A quiet day.")).toBeOnTheScreen();
    expect(screen.getByText("That’s the paper for Monday, 14 December.")).toBeOnTheScreen();
    // The only links on a quiet day are those of the fact and the ones after the colophon: there are no stories to open.
    expect(screen.getAllByRole("link")).toEqual([
      screen.getByRole("link", { name: /, (Wikipedia|NASA)$/ }),
      screen.getByRole("link", { name: "Something wrong?" }),
      screen.getByRole("link", { name: "Change the time" }),
      screen.getByRole("link", { name: "Read another paper" }),
      screen.getByRole("link", { name: "Edit this paper" }),
      screen.getByRole("link", { name: "Parked pages" }),
      screen.getByRole("link", { name: "About Slowpaper" }),
    ]);
  });

  it("ends with a quiet link to read another paper, which opens the shelf from the Edition", async () => {
    const quiet = {
      ...fixture,
      sources: {},
      edition: { ...fixture.edition, frontPage: [], sections: [], storyCount: 0 },
    };
    await print(source({ kind: "fetched", json: quiet }));
    await fireEvent.press(await screen.findByRole("link", { name: "Read another paper" }));
    expect(router.push).toHaveBeenCalledWith("/shelf");
  });

  it("ends with the editor, opened on a copy of the Starter Paper being read", async () => {
    const quiet = {
      ...fixture,
      sources: {},
      edition: { ...fixture.edition, frontPage: [], sections: [], storyCount: 0 },
    };
    await print(source({ kind: "fetched", json: quiet }));
    await fireEvent.press(await screen.findByRole("link", { name: "Edit this paper" }));
    expect(router.push).toHaveBeenCalledWith("/edit");
    expect(editingFrom()).toBe(fixture.paper.id);
  });
});

describe("coming back to the app (spec 010, item 4)", () => {
  const tomorrows = {
    ...fixture,
    date: "2026-12-15",
    edition: { ...fixture.edition, cutoff: fixture.edition.cutoff + dayMs },
  };
  const offline: FetchedJson = { kind: "offline", cause: new TypeError("Network request failed") };
  const mondays = "Monday, 14 December 2026";
  const tuesdays = "Tuesday, 15 December 2026";
  const handlers = new Set<(state: AppStateStatus) => void>();

  beforeEach(() => {
    mockIsInFront = true;
    handlers.clear();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
      handlers.add(handler);
      return { remove: () => handlers.delete(handler) } as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  /** The reader leaves the app and comes back to it, still in memory. */
  async function comeBack(): Promise<void> {
    await act(async () => {
      for (const state of ["inactive", "background", "active"] as const) {
        [...handlers].forEach((handler) => handler(state));
      }
    });
  }

  function phone(): { deps: EditionDependencies; fetchEdition: jest.Mock<() => Promise<FetchedJson>> } {
    const fetchEdition = jest.fn(async (): Promise<FetchedJson> => ({ kind: "fetched", json: fixture }));
    return { deps: { ...source(fetchEdition)() }, fetchEdition };
  }

  it("shows today's paper in place of yesterday's the next morning", async () => {
    const { deps, fetchEdition } = phone();
    await print(() => deps);
    expect(await screen.findByText(mondays)).toBeOnTheScreen();
    deps.now = duringToday + dayMs;
    fetchEdition.mockResolvedValue({ kind: "fetched", json: tomorrows });
    await comeBack();
    expect(await screen.findByText(tuesdays)).toBeOnTheScreen();
    expect(screen.queryByText(mondays)).toBeNull();
  });

  it("no longer greets once the same paper is yesterday's, before the next one is due", async () => {
    const { deps } = phone();
    await print(() => deps);
    expect(await screen.findByText(/stories today/)).toBeOnTheScreen();
    deps.now = Date.UTC(2026, 11, 15, 6, 0);
    await comeBack();
    expect(screen.getByText(mondays)).toBeOnTheScreen();
    expect(screen.queryByText(/stories today/)).toBeNull();
  });

  it("asks again for full texts that could not be fetched, and not once it has them (spec 014)", async () => {
    const { deps } = phone();
    const fetchTexts = jest.fn(async (): Promise<FetchedJson> => ({ kind: "offline", cause: "no network" }));
    deps.fetchTexts = fetchTexts;
    await print(() => deps);
    await screen.findByText(mondays);
    await waitFor(() => expect(fetchTexts).toHaveBeenCalledTimes(1));
    expect(fullTextOf({ id: "lead" })).toBeNull();

    fetchTexts.mockResolvedValue({ kind: "fetched", json: fixtureTexts });
    await comeBack();
    await waitFor(() => expect(fullTextOf({ id: "lead" })).not.toBeNull());
    await comeBack();
    expect(fetchTexts).toHaveBeenCalledTimes(2);
  });

  it("fetches the pictures without waiting for the full texts (spec 014)", async () => {
    const { deps } = phone();
    const prefetch = jest.fn(async () => true);
    const json = { ...fixture, textsPath: "papers/full-texts/slow.json" };
    await print(() => ({
      ...deps,
      fetchEdition: async () => ({ kind: "fetched", json }),
      prefetch,
      fetchTexts: () => new Promise(() => undefined),
    }));
    await screen.findByText(mondays);
    await waitFor(() =>
      expect(prefetch).toHaveBeenCalledTimes(imageUrlsOf(fixture as unknown as EditionBundle).length),
    );
  });

  it("saves the full texts of a later paper behind the one on screen, which keeps its own (spec 014)", async () => {
    const { deps } = phone();
    const written: string[] = [];
    const next = { ...tomorrows, textsPath: "papers/full-texts/next.json" };
    await print(() => ({
      ...deps,
      store: { read: async () => JSON.stringify(fixture), write: async () => undefined },
      fetchEdition: async () => ({ kind: "fetched", json: next }),
      textsStore: {
        read: async () => null,
        write: async (json) => {
          written.push((JSON.parse(json) as { textsPath: string }).textsPath);
        },
      },
      fetchTexts: async (path) => ({
        kind: "fetched",
        json: path === next.textsPath ? { version: 1, texts: {} } : fixtureTexts,
      }),
    }));
    await waitFor(() => expect(written).toContain(next.textsPath));
    expect(fullTextOf({ id: "lead" })).not.toBeNull();
  });

  it("keeps the paper, and fetches nothing, until the next delivery", async () => {
    const { deps, fetchEdition } = phone();
    await print(() => deps);
    await screen.findByText(mondays);
    fetchEdition.mockClear();
    deps.now = Date.UTC(2026, 11, 15, 6, 29);
    await comeBack();
    expect(fetchEdition).not.toHaveBeenCalled();
    // The reader has since moved their delivery to 07:15, so 06:31 is too early as well.
    deps.now = Date.UTC(2026, 11, 15, 6, 31);
    deps.clock = { deliveryTime: "07:15", timezone: "Europe/London" };
    await comeBack();
    expect(fetchEdition).not.toHaveBeenCalled();
    expect(screen.getByText(mondays)).toBeOnTheScreen();
  });

  it("looks again when the app was put away while yesterday's paper was still loading", async () => {
    const { deps, fetchEdition } = phone();
    let arrive: (fetched: FetchedJson) => void = () => undefined;
    fetchEdition.mockReturnValueOnce(
      new Promise((resolve) => {
        arrive = resolve;
      }),
    );
    await print(() => deps);
    deps.now = duringToday + dayMs;
    fetchEdition.mockResolvedValue({ kind: "fetched", json: tomorrows });
    await comeBack();
    await act(async () => arrive({ kind: "fetched", json: fixture }));
    expect(await screen.findByText(tuesdays)).toBeOnTheScreen();
  });

  describe("with a story open over the paper", () => {
    const yesterday = {
      ...fixture,
      date: "2026-12-13",
      edition: { ...fixture.edition, cutoff: fixture.edition.cutoff - dayMs },
    };

    async function printUnderStories(deps: EditionDependencies): Promise<{ inFront: (now: boolean) => Promise<void> }> {
      const dependencies = (): EditionDependencies => deps;
      const printed = (): React.JSX.Element => (
        <SafeAreaProvider initialMetrics={phoneMetrics}>
          <EditionScreen paper={morningBrief} dependencies={dependencies} />
        </SafeAreaProvider>
      );
      await render(printed());
      return {
        inFront: async (now) => {
          mockIsInFront = now;
          await screen.rerender(printed());
        },
      };
    }

    it("keeps the paper of a story left open overnight until the reader is back at it", async () => {
      const { deps, fetchEdition } = phone();
      const { inFront } = await printUnderStories(deps);
      await screen.findByText(mondays);
      await inFront(false);
      deps.now = duringToday + dayMs;
      fetchEdition.mockResolvedValue({ kind: "fetched", json: tomorrows });
      await comeBack();
      expect(lastPrintedEdition()?.date).toBe("2026-12-14");
      await inFront(true);
      expect(await screen.findByText(tuesdays)).toBeOnTheScreen();
      expect(lastPrintedEdition()?.date).toBe("2026-12-15");
    });

    it("keeps the paper of a story opened while today's is still downloading", async () => {
      const { deps, fetchEdition } = phone();
      const { inFront } = await printUnderStories(deps);
      await screen.findByText(mondays);
      let arrive: (fetched: FetchedJson) => void = () => undefined;
      fetchEdition.mockReturnValueOnce(
        new Promise((resolve) => {
          arrive = resolve;
        }),
      );
      deps.now = duringToday + dayMs;
      await comeBack();
      await inFront(false);
      await act(async () => arrive({ kind: "fetched", json: tomorrows }));
      expect(lastPrintedEdition()?.date).toBe("2026-12-14");
      await inFront(true);
      expect(await screen.findByText(tuesdays)).toBeOnTheScreen();
    });

    it.each([
      ["opened offline", offline, /You’re offline/],
      ["running late", { kind: "fetched", json: yesterday } as FetchedJson, /running late/],
    ])("keeps yesterday's paper, %s, when today's arrives on its own", async (_why, before, line) => {
      jest.useFakeTimers();
      const { deps, fetchEdition } = phone();
      deps.store = { read: async () => JSON.stringify(yesterday), write: async () => undefined };
      fetchEdition.mockResolvedValue(before);
      const { inFront } = await printUnderStories(deps);
      await screen.findByText(line);
      await inFront(false);
      fetchEdition.mockResolvedValue({ kind: "fetched", json: fixture });
      await act(() => jest.advanceTimersByTimeAsync(notArrivedRetryMs));
      expect(fetchEdition).toHaveBeenCalledTimes(2);
      expect(lastPrintedEdition()?.date).toBe("2026-12-13");
      await inFront(true);
      expect(await screen.findByText(mondays)).toBeOnTheScreen();
    });
  });

  it("brings today's paper in once a reader who opened yesterday's offline is back online", async () => {
    jest.useFakeTimers();
    const { deps, fetchEdition } = phone();
    const yesterday = {
      ...fixture,
      date: "2026-12-13",
      edition: { ...fixture.edition, cutoff: fixture.edition.cutoff - dayMs },
    };
    deps.store = { read: async () => JSON.stringify(yesterday), write: async () => undefined };
    fetchEdition.mockResolvedValue(offline);
    await print(() => deps);
    expect(await screen.findByText("You’re offline. This is the paper for Sunday, 13 December.")).toBeOnTheScreen();
    fetchEdition.mockResolvedValue({ kind: "fetched", json: fixture });
    await act(() => jest.advanceTimersByTimeAsync(notArrivedRetryMs));
    expect(await screen.findByText(mondays)).toBeOnTheScreen();
    expect(screen.queryByText(/offline/)).toBeNull();
  });
});

describe("an own Paper put aside", () => {
  it("says so above the Starter Paper it came from, which opened instead", async () => {
    const own = ownPaperStoreFrom(
      {
        readSync: () => JSON.stringify({ from: fixture.paper.id }),
        write: async () => undefined,
        keepAside: () => undefined,
      },
      () => undefined,
    );
    await print(source({ kind: "fetched", json: fixture }), own);
    expect(
      await screen.findByText(
        "Your own paper couldn’t be read, so it was put aside on this device. The Morning Brief opened instead.",
      ),
    ).toBeOnTheScreen();
  });
});

describe("the delivery time at the end of the Edition (spec 010)", () => {
  it("names the reader's own sources that this paper went without, at its end", async () => {
    const [first, ...others] = fixture.paper.rules.sources;
    const missing = { ...first, name: "Liman Haber", feed: { language: "tr", missing: "noAnswer" } };
    const rules = { ...fixture.paper.rules, sources: [missing, ...others] };
    await print(source({ kind: "fetched", json: { ...fixture, paper: { ...fixture.paper, rules } } }));
    expect(
      await screen.findByText("This paper went without Liman Haber: it gave no stories we could read in time."),
    ).toBeOnTheScreen();
  });

  it.each([
    ["the main story", 0, largeTextWindow.width],
    ["a story in a column", 1, largeTextWindow.width],
    ["the main story of a wide page", 0, 1210],
  ])("prints %s in Arabic from the right, in its own language", async (_, place, width) => {
    windowDimensions.mockReturnValue({ ...largeTextWindow, width, fontScale: 1 });
    const title = "الميناء يفتح من جديد";
    const [first, ...others] = fixture.paper.rules.sources;
    const sources = [{ ...first, feed: { language: "ar", missing: null } }, ...others];
    const frontPage = fixture.edition.frontPage.map((item, index) =>
      index === place ? { ...item, article: { ...item.article, title, sourceId: first?.sourceId } } : item,
    );
    const json = {
      ...fixture,
      paper: { ...fixture.paper, rules: { ...fixture.paper.rules, sources } },
      edition: { ...fixture.edition, frontPage },
    };
    await print(source({ kind: "fetched", json }));
    const headline = await screen.findByText(title);
    expect(headline).toHaveStyle({ writingDirection: "rtl", textAlign: "right" });
    expect(headline.props.accessibilityLanguage).toBe("ar");
    expect(screen.getByText("Change the time")).not.toHaveStyle({ textAlign: "right" });
  });

  it("offers Change the time under Next edition, which opens the Delivery time sheet", async () => {
    await print(source({ kind: "fetched", json: fixture }));
    await fireEvent.press(await screen.findByRole("link", { name: "Change the time" }));
    expect(router.push).toHaveBeenCalledWith("/delivery-time");
  });

  it("moves Next edition to a new time at once, and leaves the Edition as it is", async () => {
    const delivery = deliveryTimeFrom({ readSync: () => null, write: async () => undefined }, jest.fn());
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={source({ kind: "fetched", json: fixture })}
          delivery={delivery}
        />
      </SafeAreaProvider>,
    );
    expect(await screen.findByText("Next edition 06:30.")).toBeOnTheScreen();
    await act(async () => delivery.choose("07:15"));
    expect(screen.getByText("Next edition 07:15.")).toBeOnTheScreen();
    expect(screen.getByText("That’s the paper for Monday, 14 December.")).toBeOnTheScreen();
  });
});

describe("Print a paper now (spec 021, step 3)", () => {
  const mine = {
    ...fixture,
    paper: { ...fixture.paper, id: ownPaperId },
    sources: {},
    edition: { ...fixture.edition, paperId: ownPaperId, frontPage: [], sections: [], storyCount: 0 },
  };
  const later = { ...fixture.edition, paperId: ownPaperId, cutoff: duringToday - 1 };
  const news = {
    ...fixture,
    paper: mine.paper,
    edition: {
      ...later,
      frontPage: later.frontPage.map((item) => ({ ...item, article: { ...item.article, firstSeenAt: later.cutoff } })),
    },
  };

  /** A phone that has printed the reader's own quiet paper, and what the newest stories bring. */
  function phoneWith(fetchNow: () => Promise<FetchedJson>): () => EditionDependencies {
    let saved = JSON.stringify(mine);
    const store = { read: async () => saved, write: async (json: string) => void (saved = json) };
    const dependencies = { ...source({ kind: "fetched", json: mine })(), store, fetchNow };
    return () => dependencies;
  }

  async function open(dependencies: () => EditionDependencies, parked: ParkedStore = storeInMemory()): Promise<void> {
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen paper={{ id: ownPaperId, name: "Mine" }} dependencies={dependencies} parked={parked} />
      </SafeAreaProvider>,
    );
  }
  const tapPrint = async (): Promise<void> => {
    await fireEvent.press(await screen.findByRole("link", { name: "Print a paper now" }));
  };

  it("says that it is printing, then shows the new paper with the pages parked since", async () => {
    let arrive: (fetched: FetchedJson) => void = () => undefined;
    const parked = storeInMemory();
    await open(
      phoneWith(() => new Promise((resolve) => (arrive = resolve))),
      parked,
    );
    await screen.findByText("A quiet day.");
    await act(() =>
      parked.change((now) => park(now, { url: "https://example.org/tides", title: "Tides", at: duringToday })),
    );
    await tapPrint();
    expect(screen.getByRole("link", { name: "Printing your paper…" })).toBeOnTheScreen();
    await act(async () => arrive({ kind: "fetched", json: news }));
    expect(await screen.findByText(/ Your parked page is on page two\.$/)).toBeOnTheScreen();
    expect(screen.queryByText("A quiet day.")).toBeNull();
    expect(screen.getByText("Monday, 14 December 2026")).toBeOnTheScreen();
  });

  it("prints the pages shared from other apps before the tap and while it prints", async () => {
    let arrive: (fetched: FetchedJson) => void = () => undefined;
    const parked = storeInMemory();
    const share = (title: string): Promise<void> => {
      const shared = { url: `https://example.org/${title}`, title, summary: null, at: duringToday };
      const file = { name: title, readSync: () => JSON.stringify(shared), remove: () => undefined };
      return act(() => takeInShared(parked, { isHere: () => true, files: () => [file] }));
    };
    await open(
      phoneWith(() => new Promise((resolve) => (arrive = resolve))),
      parked,
    );
    await screen.findByText("A quiet day.");
    await share("tides");
    expect(screen.queryByText(/parked page/)).toBeNull();
    await tapPrint();
    await share("winds");
    await act(async () => arrive({ kind: "fetched", json: news }));
    expect(await screen.findByText(/ Your two parked pages are on page two\.$/)).toBeOnTheScreen();
  });

  it.each<[string, FetchedJson, string]>([
    [
      "nothing new came",
      { kind: "fetched", json: mine },
      "Nothing new has come in since this paper. We look for stories every hour.",
    ],
    ["the phone is offline", { kind: "offline", cause: "none" }, "You’re offline. A new paper needs a connection."],
    [
      "our server fails",
      { kind: "failed", reason: "answered 503" },
      "Your new paper didn’t come through. Try again in a moment.",
    ],
  ])("keeps the paper and says why when %s", async (_, fetched, line) => {
    await open(phoneWith(async () => fetched));
    await tapPrint();
    expect(await screen.findByText(line)).toBeOnTheScreen();
    expect(screen.getByText("A quiet day.")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Print a paper now" })).toBeOnTheScreen();
  });

  it("says that a parked page waits when no new story has come in", async () => {
    const parked = storeInMemory();
    await open(
      phoneWith(async () => ({ kind: "fetched", json: mine })),
      parked,
    );
    await screen.findByText("A quiet day.");
    await act(() => parked.change((now) => park(now, { url: "https://example.org/a", title: "A", at: duringToday })));
    await tapPrint();
    expect(
      await screen.findByText(/^No new stories yet, so what you parked waits for the next paper\./),
    ).toBeOnTheScreen();
  });

  it("is for the day itself before that day's own paper is due, which still comes", async () => {
    const evenings = { deliveryTime: "18:00", timezone: "Europe/London" };
    const dependencies = phoneWith(async () => ({ kind: "fetched", json: news }))();
    const sundays = { ...mine, date: "2026-12-13", edition: { ...mine.edition, cutoff: duringToday - dayMs } };
    await dependencies.store.write(JSON.stringify(sundays));
    const parked = storeInMemory();
    await open(() => ({ ...dependencies, clock: evenings }), parked);
    expect(await screen.findByText("Sunday, 13 December 2026")).toBeOnTheScreen();
    await act(() => parked.change((now) => park(now, { url: "https://example.org/a", title: "A", at: duringToday })));
    await tapPrint();
    expect(await screen.findByText("Monday, 14 December 2026")).toBeOnTheScreen();
    expect(screen.getByText(/stories today/)).toBeOnTheScreen();
    expect(JSON.parse((await dependencies.store.read()) as string)).toMatchObject({
      date: "2026-12-13",
      edition: { nextDelivery: Date.UTC(2026, 11, 14, 18, 0) },
    });
    expect(parked.current()).toMatchObject({ lastPrinted: "2026-12-13", links: [{ printedOn: "2026-12-14" }] });
  });
});

describe("pages the reader parked (spec 021, step 1)", () => {
  const quiet = {
    ...fixture,
    sources: {},
    edition: { ...fixture.edition, frontPage: [], sections: [], storyCount: 0 },
  };
  const quietToday = source({ kind: "fetched", json: quiet });
  const address = "https://click.letter.example/abc";

  async function parkedBefore(title: string | null): Promise<ParkedStore> {
    const store = storeInMemory();
    await store.change((parked) => park(parked, { url: address, title, at: duringToday - dayMs }));
    return store;
  }

  async function open(dependencies: () => EditionDependencies, parked: ParkedStore): Promise<void> {
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen paper={morningBrief} dependencies={dependencies} parked={parked} />
      </SafeAreaProvider>,
    );
  }

  it("prints them on their own page, and the opening line says where", async () => {
    await open(today, await parkedBefore("Tides"));
    expect(await screen.findByText(/ Your parked page is on page two\.$/)).toBeOnTheScreen();
    expect(screen.getByText("Page 1 of 6")).toBeOnTheScreen();
  });

  it("keeps one for the next paper, and lets it go again", async () => {
    const parked = await parkedBefore("Tides");
    await open(quietToday, parked);
    expect(
      await screen.findByText(/^Nothing new from your sources .* Your parked page is on page two\.$/),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "Parked" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: /^Tides\. click\.letter\.example\. Parked on/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Keep for the next paper: Tides" }));
    expect(waitingLinks(parked.current())).toHaveLength(1);
    await fireEvent.press(screen.getByRole("button", { name: "In the next paper too: Tides" }));
    expect(waitingLinks(parked.current())).toEqual([]);
  });

  it("prints them once: another Paper of that day has them too, what is parked later waits, and so does the next", async () => {
    const parked = await parkedBefore("Tides");
    await open(quietToday, parked);
    await screen.findByText("Tides");
    await act(() => parked.change((now) => park(now, { url: "https://b.example/", title: "Later", at: duringToday })));
    expect(screen.queryByText("Later")).toBeNull();
    await screen.unmount();
    await open(quietToday, parked);
    expect(await screen.findByText("Tides")).toBeOnTheScreen();
    await screen.unmount();
    const tomorrow = {
      ...quiet,
      date: "2026-12-15",
      edition: { ...quiet.edition, cutoff: quiet.edition.cutoff + dayMs },
    };
    const deps = { ...source({ kind: "fetched", json: tomorrow })(), now: duringToday + dayMs };
    await open(() => deps, parked);
    expect(await screen.findByText("Later")).toBeOnTheScreen();
    expect(screen.queryByText("Tides")).toBeNull();
  });

  it("counts none as printed while iOS runs the app in the background, until the reader is there", async () => {
    const listening = AppState.addEventListener as jest.MockedFunction<typeof AppState.addEventListener>;
    listening.mockClear();
    const parked = await parkedBefore("Tides");
    AppState.currentState = "background";
    await open(quietToday, parked);
    expect(await screen.findByText("Tides")).toBeOnTheScreen();
    expect(parked.current().lastPrinted).toBeNull();
    AppState.currentState = "active";
    await act(async () =>
      listening.mock.calls.forEach(([, handler]) => (handler as (state: string) => void)("active")),
    );
    expect(parked.current().lastPrinted).toBe("2026-12-14");
  });

  it("counts none as printed in a paper that nobody saw before the next one came", async () => {
    const listening = AppState.addEventListener as jest.MockedFunction<typeof AppState.addEventListener>;
    listening.mockClear();
    const parked = await parkedBefore("Tides");
    const tomorrow = {
      ...quiet,
      date: "2026-12-15",
      edition: { ...quiet.edition, cutoff: quiet.edition.cutoff + dayMs },
    };
    let deps = quietToday();
    AppState.currentState = "background";
    await open(() => deps, parked);
    await screen.findByText("Tides");
    deps = { ...source({ kind: "fetched", json: tomorrow })(), now: duringToday + dayMs };
    AppState.currentState = "active";
    await act(async () =>
      listening.mock.calls.forEach(([, handler]) => (handler as (state: string) => void)("active")),
    );
    expect(await screen.findByText("Tides")).toBeOnTheScreen();
    expect(parked.current()).toMatchObject({ lastPrinted: "2026-12-15", links: [{ printedOn: "2026-12-15" }] });
  });

  it("puts none in yesterday's paper while today's is late, so today's has them", async () => {
    const parked = await parkedBefore("Tides");
    const deps = { ...source({ kind: "failed", reason: "late" }, JSON.stringify(quiet))(), now: duringToday + dayMs };
    await open(() => deps, parked);
    expect(await screen.findByText(/running late/)).toBeOnTheScreen();
    expect(screen.queryByText("Tides")).toBeNull();
    expect(waitingLinks(parked.current())).toHaveLength(1);
  });

  it("asks our server for the same as without them, and only the page itself for its title (Private criterion)", async () => {
    const ours = "https://papers.example";
    const requests = async (parked: ParkedStore): Promise<{ url: string; init: unknown }[]> => {
      const asked: { url: string; init: unknown }[] = [];
      const fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
        const { signal: _signal, ...rest } = init ?? {};
        asked.push({ url: String(url), init: rest });
        return String(url).startsWith(ours) ? Response.json(quiet) : new Response("<title>Tides</title>");
      });
      const deps = { ...quietToday(), fetchEdition: editionSource("morning-brief", ours) };
      await open(() => deps, parked);
      await screen.findByText("A quiet day.");
      if (parked.current().links.length > 0) {
        await screen.findByText("Tides");
      }
      await screen.unmount();
      fetchSpy.mockRestore();
      return asked;
    };
    const without = await requests(storeInMemory());
    const asked = await requests(await parkedBefore(null));
    expect(without).toHaveLength(1);
    expect(asked.filter(({ url }) => url.startsWith(ours))).toEqual(without);
    expect(asked.filter(({ url }) => !url.startsWith(ours)).map(({ url }) => url)).toEqual([address]);
  });
});

describe("the reader's day (spec 021, step 2)", () => {
  const noWeather = (): WeatherDesk => weatherDeskFrom(weatherStoreFrom(fileInMemory()), null);
  async function weatherInUtrecht(): Promise<WeatherDesk> {
    const town = { name: "Utrecht, Netherlands", latitude: 52.09, longitude: 5.12 };
    const weather = weatherDeskFrom(weatherStoreFrom(fileInMemory()), {
      permission: () => "notAsked",
      askPermission: async () => "notAsked",
      findTown: async () => town,
      forecast: async () => ({
        days: [{ date: fixture.date, low: 4, high: 9, chance: 0.7, falls: "rain" }],
        sources: "https://sources.example",
      }),
    });
    await weather.store.change(() => ({ isOn: true, town }));
    await weather.ask();
    return weather;
  }
  const calendar: PhoneCalendar = {
    permission: () => "allowed",
    askPermission: async () => "allowed",
    calendars: () => [],
    appointments: () => [{ title: "Dentist", isAllDay: false, starts: "09:30", ends: "10:00" }],
  };

  async function open(
    dependencies: () => EditionDependencies,
    isOn: boolean,
    weather: WeatherDesk = noWeather(),
  ): Promise<void> {
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn }));
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={dependencies}
          parked={storeInMemory()}
          yourDay={{ store, calendar, weather }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText(/^Good morning\./);
  }

  it("stands on page one once it is turned on", async () => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(duringToday);
    await open(today, false);
    expect(screen.queryByText("Dentist")).toBeNull();
    await screen.unmount();
    await open(today, true);
    expect(screen.getByRole("header", { name: "Your day" })).toBeOnTheScreen();
    expect(screen.getByLabelText("09:30, Dentist")).toBeOnTheScreen();
    clock.mockRestore();
  });

  it("stands in the paper as soon as the calendar is allowed, where it was turned on before iOS was asked", async () => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(duringToday);
    let permission: ReturnType<PhoneCalendar["permission"]> = "notAsked";
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn: true }));
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={today}
          parked={storeInMemory()}
          yourDay={{ store, calendar: { ...calendar, permission: () => permission }, weather: noWeather() }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText(/^Good morning\./);
    expect(screen.queryByText("Dentist")).toBeNull();
    permission = "allowed";
    await act(() => store.change((current) => ({ ...current, isOn: true })));
    expect(await screen.findByText("Dentist")).toBeOnTheScreen();
    clock.mockRestore();
  });

  it("stands beside the news in four columns, with the parked pages under it, and is read after the news", async () => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(duringToday);
    windowDimensions.mockReturnValue({ width: 1210, height: 834, scale: 2, fontScale: 1 });
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn: true }));
    const parked = storeInMemory();
    await parked.change((current) =>
      park(current, { url: "https://letter.example/tides", title: "Tides", at: duringToday - dayMs }),
    );
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={today}
          parked={parked}
          yourDay={{ store, calendar, weather: noWeather() }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText("Tides");
    const headers = screen.getAllByRole("header").map((header) => header.props.children);
    expect(headers.slice(1, 3)).toEqual(["Your day", "Parked"]);
    expect(screen.queryByText(/on page two/)).toBeNull();
    const texts = screen.getAllByText(/./).map((text) => text.props.children);
    const [news, day, page] = [
      "The last letterpress printer on Quay Street takes an apprentice",
      "Dentist",
      "Tides",
    ].map((text) => texts.indexOf(text)) as [number, number, number];
    expect(news > 0 && news < day && day < page).toBe(true);
    clock.mockRestore();
  });

  it("has the Front Page's last story under it in four columns when no page is parked", async () => {
    windowDimensions.mockReturnValue({ width: 1210, height: 834, scale: 2, fontScale: 1 });
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn: true }));
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={today}
          parked={storeInMemory()}
          yourDay={{ store, calendar, weather: noWeather() }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText("Dentist");
    const texts = screen.getAllByText(/./).map((text) => text.props.children);
    const front = fixture.edition.frontPage.map(({ article }) => texts.indexOf(article.title));
    const day = texts.indexOf("Dentist");
    expect(front.every((at) => at > 0)).toBe(true);
    expect(front.filter((at) => at > day)).toEqual([front.at(-1)]);
  });

  it("has the weather alone across the page in four columns, and the front page stays as it was", async () => {
    const clock = jest.spyOn(Date, "now").mockReturnValue(duringToday);
    windowDimensions.mockReturnValue({ width: 1210, height: 834, scale: 2, fontScale: 1 });
    const weather = await weatherInUtrecht();
    const store = yourDayStoreFrom(fileInMemory());
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={today}
          parked={storeInMemory()}
          yourDay={{ store, calendar, weather }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText("4° to 9°. Rain is likely, 70%.");
    const texts = screen.getAllByText(/./).map((text) => text.props.children);
    const front = fixture.edition.frontPage.map(({ article }) => texts.indexOf(article.title));
    expect(front.every((at) => at > texts.indexOf("Your day"))).toBe(true);
    clock.mockRestore();
  });

  it("has no place without permission, not even a column", async () => {
    windowDimensions.mockReturnValue({ width: 1210, height: 834, scale: 2, fontScale: 1 });
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn: true }));
    const refused = { ...calendar, permission: () => "refused" as const };
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen
          paper={morningBrief}
          dependencies={today}
          parked={storeInMemory()}
          yourDay={{ store, calendar: refused, weather: noWeather() }}
        />
      </SafeAreaProvider>,
    );
    await screen.findByText("In this edition");
    expect(screen.queryByRole("header", { name: "Your day" })).toBeNull();
  });

  it("tells our server nothing (Private criterion)", async () => {
    const asked: string[][] = [];
    for (const isOn of [false, true]) {
      const requests: string[] = [];
      const fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
        const { signal: _signal, ...rest } = init ?? {};
        requests.push(JSON.stringify([String(url), rest]));
        return Response.json(fixture);
      });
      const deps = { ...today(), fetchEdition: editionSource("morning-brief", "https://papers.example") };
      await open(() => deps, isOn, isOn ? await weatherInUtrecht() : undefined);
      await screen.unmount();
      fetchSpy.mockRestore();
      asked.push(requests);
    }
    expect(asked[0]?.length).toBeGreaterThan(0);
    expect(asked[1]).toEqual(asked[0]);
  });
});

describe("the links at the end of the Edition", () => {
  const printNow = { label: "Print a paper now", onPress: () => undefined };
  const labels = (paperId: string, hasOwnPaper: boolean, hasCalendar = false): string[] | undefined =>
    endLinks(paperId, hasOwnPaper, false, printNow, hasCalendar).actions?.map((link) => link.label);

  it("offer the editor on a Starter Paper until the reader has their own, and always on their own", () => {
    expect(labels("morning-brief", false)).toEqual([
      "Read another paper",
      "Edit this paper",
      "Parked pages",
      "About Slowpaper",
    ]);
    expect(labels("morning-brief", true)).toEqual(["Read another paper", "Parked pages", "About Slowpaper"]);
    expect(labels("yours", true)).toEqual([
      "Print a paper now",
      "Read another paper",
      "Edit this paper",
      "Parked pages",
      "About Slowpaper",
    ]);
    expect(labels("morning-brief", true, true)).toEqual([
      "Read another paper",
      "Parked pages",
      "Your day",
      "About Slowpaper",
    ]);
  });

  it("open the reader's own Paper in the editor, not a copy", () => {
    endLinks("yours", true, false, printNow, false).actions?.[2]?.onPress();
    expect(editingFrom()).toBeUndefined();
  });

  it("leave Make it yours out on the reader's own Paper, or a Starter Paper once they have one", () => {
    expect(endLinks("yours", true, true, printNow, false).invitation).toBeUndefined();
    expect(endLinks("morning-brief", true, true, printNow, false).invitation).toBeUndefined();
  });
});

describe("Make it yours (spec 012, item 4)", () => {
  const quiet = {
    ...fixture,
    sources: {},
    edition: { ...fixture.edition, frontPage: [], sections: [], storyCount: 0 },
  };
  const nextDay = {
    ...quiet,
    date: "2026-12-15",
    edition: { ...quiet.edition, cutoff: quiet.edition.cutoff + dayMs },
  };

  it("invites the reader to edit at the end of their first Edition, and not of the next day's", async () => {
    const first = firstEditionFrom({ readSync: () => null, write: async () => undefined }, jest.fn());
    const deps = { ...source({ kind: "fetched", json: quiet })() };
    await render(
      <SafeAreaProvider initialMetrics={phoneMetrics}>
        <EditionScreen paper={morningBrief} dependencies={() => deps} first={first} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "Make it yours" })).toBeOnTheScreen();
    expect(screen.getByText("Choose its name, sections and sources.")).toBeOnTheScreen();
    expect(screen.getAllByRole("link", { name: "Edit this paper" })).toHaveLength(1);
    await fireEvent.press(screen.getByRole("link", { name: "Edit this paper" }));
    expect(router.push).toHaveBeenCalledWith("/edit");

    deps.now = duringToday + dayMs;
    deps.fetchEdition = async () => ({ kind: "fetched", json: nextDay });
    await act(() => openTodaysEdition());
    expect(await screen.findByText("Tuesday, 15 December 2026")).toBeOnTheScreen();
    expect(screen.queryByText("Make it yours")).toBeNull();
    expect(screen.getByRole("link", { name: "Edit this paper" })).toBeOnTheScreen();
  });
});
