import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, parseEditionBundle, starterPapers } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { shownEdition } from "../edition/CurrentEdition";
import type { FetchedJson } from "../edition/EditionSource";
import { liveDependencies } from "../edition/LiveDependencies";
import { type OwnPaperStore, ownPaperStoreFrom } from "../own/OwnPaperStore";
import { chosenPaperFrom } from "./ChosenPaper";
import type { ShelfDependencies } from "./OpenShelf";
import { ShelfScreen } from "./ShelfScreen";
import { offlineLine } from "./ShelfWords";

jest.mock("../app-shell/Router", () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));
jest.mock("../app-shell/Network", () => ({ deviceHasNetwork: async () => true }));
jest.mock("../edition/LiveDependencies", () => ({ liveDependencies: jest.fn() }));
jest.mock("../edition/CurrentEdition", () => ({ shownEdition: jest.fn(() => null) }));
jest.mock("../delivery/DeliveryTimeFile", () => ({
  deliveryTimeFile: { readSync: () => null, write: async () => undefined },
}));
jest.mock("./ChosenPaperFile", () => ({ chosenPaperFile: { readSync: () => null, write: async () => undefined } }));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

/** Monday 14 December 2026, the fixture Edition's day. */
const onTheFixturesDay = (): number => new Date(2026, 11, 14, 9, 0).getTime();

function fixtureBundle(): EditionBundle {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}

type Answer = FetchedJson | Promise<FetchedJson>;

const notArrived: FetchedJson = { kind: "offline", cause: new TypeError("Network request failed") };

/** A phone with nothing saved, where The Morning Brief's Edition is answered as given and no other has arrived. */
function shelfAnswering(morningBrief: Answer, over: Partial<ShelfDependencies> = {}): () => ShelfDependencies {
  const log = (): void => undefined;
  const deps: ShelfDependencies = {
    editionOf: (paperId) => ({
      store: { read: async () => null, write: async () => undefined },
      fetchEdition: async () => (paperId === "morning-brief" ? morningBrief : notArrived),
      now: Date.UTC(2026, 11, 14, 9, 0),
      clock: { deliveryTime: "06:30", timezone: "Europe/London" },
      log,
      note: log,
      earlierStore: { read: async () => null, write: async () => undefined },
      textsStore: { read: async () => null, write: async () => undefined },
      fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
      prefetch: async () => true,
    }),
    shown: () => null,
    fetchShelf: async () => ({ kind: "failed", reason: "not asked for" }),
    delivery: () => Date.UTC(2026, 11, 14, 6, 30),
    hasNetwork: async () => true,
    log,
    note: log,
    ...over,
  };
  return () => deps;
}

function chosenFile(paperId: string | null) {
  const written: string[] = [];
  const file = {
    readSync: () => (paperId === null ? null : JSON.stringify({ paperId })),
    write: async (text: string) => {
      written.push(text);
    },
  };
  return { chosen: chosenPaperFrom(file, () => undefined), written };
}

async function open(
  fetched: Answer,
  {
    fromEdition = false,
    reading = null,
    own,
    shelf,
  }: { fromEdition?: boolean; reading?: string | null; own?: OwnPaperStore; shelf?: Partial<ShelfDependencies> } = {},
) {
  const { chosen, written } = chosenFile(reading);
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <ShelfScreen
        fromEdition={fromEdition}
        dependencies={shelfAnswering(fetched, shelf)}
        chosen={chosen}
        now={onTheFixturesDay}
        own={own}
      />
    </SafeAreaProvider>,
  );
  return { chosen, written };
}

const today: FetchedJson = { kind: "fetched", json: fixture };

describe("Pick your paper", () => {
  it("shows only the heading and its line while the shelf is on its way", async () => {
    jest.useFakeTimers();
    await open(new Promise<FetchedJson>(() => undefined));
    expect(screen.getByRole("header", { name: "Pick your paper" })).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Four papers, printed this morning. Pick one to start; you can change it at the end of any edition.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
    jest.useRealTimers();
  });

  it("shows every Starter Paper in order as a mini front page, and nothing else", async () => {
    await open(today);
    const pages = await screen.findAllByRole("button");
    expect(pages.map((page) => page.props.accessibilityLabel)).toEqual([
      "The Morning Brief. The day’s news, the world, science, culture and sport, in one paper. Today: Coastal towns agree a shared plan to hold back winter storms. The Harbour Courier",
      "The World Desk. Governments, diplomacy and reporting from around the world.",
      "The Technology Ledger. Space, science, digital rights and security.",
      "The Culture Review. The arts, and stories from libraries, archives and museums.",
    ]);
    expect(screen.queryByRole("button", { name: /^Back to/ })).toBeNull();
  });

  it("remembers the Paper picked with one tap, and leaves the first screen to turn into its Edition", async () => {
    jest.mocked(router.replace).mockClear();
    const { chosen, written } = await open(today);
    await fireEvent.press(await screen.findByRole("button", { name: /^The World Desk\./ }));
    expect(chosen.current()?.id).toBe("world-desk");
    expect(written).toEqual([JSON.stringify({ paperId: "world-desk" })]);
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
  });

  it("leads to About Slowpaper from its foot", async () => {
    await open(today);
    await fireEvent.press(await screen.findByRole("link", { name: "About Slowpaper" }));
    expect(router.push).toHaveBeenCalledWith("/about");
  });

  it("says it is offline, and shows each Paper's name and description, without a network", async () => {
    await open(notArrived, { shelf: { hasNetwork: async () => false } });
    expect(await screen.findByText(offlineLine)).toBeOnTheScreen();
    expect((await screen.findAllByRole("button")).map((page) => page.props.accessibilityLabel)).toEqual(
      starterPapers.map((paper) => `${paper.name}. ${paper.description}`),
    );
  });

  it("shows names and descriptions under the usual line when the Editions fail", async () => {
    await open({ kind: "failed", reason: "answered 503" });
    expect(await screen.findAllByRole("button")).toHaveLength(4);
    expect(screen.queryByText(offlineLine)).toBeNull();
  });

  it("shows names and descriptions when opening the shelf goes wrong, and logs it", async () => {
    const log = jest.fn();
    const editionOf = (): never => {
      throw new Error("no store");
    };
    await open(today, { shelf: { log, editionOf } });
    expect(await screen.findAllByRole("button")).toHaveLength(4);
    expect(log).toHaveBeenCalledWith("Opening the shelf failed", expect.any(Error));
  });
});

describe("a shelf left open", () => {
  const handlers = new Set<(state: AppStateStatus) => void>();
  const tomorrow = Date.UTC(2026, 11, 15, 6, 30);

  beforeEach(() => {
    handlers.clear();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
      handlers.add(handler);
      return { remove: () => handlers.delete(handler) } as ReturnType<typeof AppState.addEventListener>;
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function comeBack(): Promise<void> {
    await act(async () => handlers.forEach((handler) => handler("active")));
  }

  function titled(headline: string): FetchedJson {
    const bundle = fixtureBundle();
    const [lead, ...rest] = bundle.edition.frontPage;
    if (lead === undefined) {
      throw new Error("The fixture has no lead");
    }
    const changed = { ...lead, article: { ...lead.article, title: headline } };
    return { kind: "fetched", json: { ...bundle, edition: { ...bundle.edition, frontPage: [changed, ...rest] } } };
  }

  it("shows the new day's front pages when the reader comes back after their delivery time", async () => {
    const delivery = jest.fn(() => Date.UTC(2026, 11, 14, 6, 30));
    const deps = shelfAnswering(today)();
    const answers = [titled("Monday’s story"), titled("Tuesday’s story")];
    const editionOf = (paperId: string) => {
      const edition = deps.editionOf(paperId);
      return paperId === "morning-brief"
        ? { ...edition, fetchEdition: async () => answers.shift() ?? notArrived }
        : edition;
    };
    await open(today, { shelf: { delivery, editionOf } });
    expect(await screen.findByRole("button", { name: /Monday’s story/ })).toBeOnTheScreen();
    delivery.mockReturnValue(tomorrow);
    await comeBack();
    expect(await screen.findByRole("button", { name: /Tuesday’s story/ })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Monday’s story/ })).toBeNull();
  });

  it("stays as it is when the reader comes back before then", async () => {
    const editionOf = jest.fn(shelfAnswering(today)().editionOf);
    await open(today, { shelf: { editionOf } });
    await screen.findAllByRole("button");
    await comeBack();
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(editionOf).toHaveBeenCalledTimes(4);
  });

  it("no longer keeps the Edition under it for the Paper being read, which looks for its next one too", async () => {
    const delivery = jest.fn(() => Date.UTC(2026, 11, 14, 6, 30));
    const read = titled("The story being read");
    const shown = read.kind === "fetched" ? (read.json as EditionBundle) : null;
    await open(titled("The next day’s story"), {
      fromEdition: true,
      reading: "morning-brief",
      shelf: { delivery, shown: () => shown },
    });
    expect(
      await screen.findByRole("button", { name: /You’re reading this one.*The story being read/ }),
    ).toBeOnTheScreen();
    delivery.mockReturnValue(tomorrow);
    await comeBack();
    expect(await screen.findByRole("button", { name: /The next day’s story/ })).toBeOnTheScreen();
  });

  it("looks for the next paper on return when the one being read was already yesterday's on opening", async () => {
    const yesterday = fixtureBundle();
    const shown = { ...yesterday, date: "2026-12-13" };
    const deps = { fromEdition: true, reading: "morning-brief", shelf: { shown: () => shown } };
    await open(titled("Today’s story"), deps);
    expect(await screen.findByRole("button", { name: /reading this one.*Sunday, 13 December:/ })).toBeOnTheScreen();
    await comeBack();
    expect(await screen.findByRole("button", { name: /reading this one.*Today’s story/ })).toBeOnTheScreen();
  });
});

describe("Read another paper", () => {
  it("frames the Paper being read, under the way back to it", async () => {
    await open(today, { fromEdition: true, reading: "world-desk" });
    expect(screen.getByRole("header", { name: "Read another paper" })).toBeOnTheScreen();
    expect(
      screen.getByText("Today’s other papers. Pick one to switch to it; going back keeps your place."),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole("button", {
        name: "The World Desk. You’re reading this one. Governments, diplomacy and reporting from around the world.",
      }),
    ).toBeOnTheScreen();
  });

  it("goes back to the Edition without changing the choice", async () => {
    const { chosen, written } = await open(today, { fromEdition: true, reading: "world-desk" });
    await fireEvent.press(screen.getByRole("button", { name: "Back to The World Desk" }));
    expect(router.back).toHaveBeenCalled();
    expect(chosen.current()?.id).toBe("world-desk");
    expect(written).toEqual([]);
  });

  it("switches to the Paper picked and goes back to the Edition, which is now that Paper's", async () => {
    const { chosen } = await open(today, { fromEdition: true, reading: "world-desk" });
    await fireEvent.press(await screen.findByRole("button", { name: /^The Culture Review\./ }));
    expect(chosen.current()?.id).toBe("culture-review");
    expect(router.back).toHaveBeenCalled();
  });

  it("opens the Edition in place of going back when there is nothing to go back to", async () => {
    jest.mocked(router.canGoBack).mockReturnValueOnce(false);
    await open(today, { fromEdition: true, reading: "world-desk" });
    await fireEvent.press(screen.getByRole("button", { name: "Back to The World Desk" }));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("says the reader's own Paper was put aside when it named no paper to open instead", async () => {
    const own = ownPaperStoreFrom(
      { readSync: () => "{", write: async () => undefined, keepAside: () => undefined },
      () => undefined,
    );
    await open(today, { own });
    expect(
      screen.getByText("Your own paper couldn’t be read, so it was put aside on this device. Pick a paper to read."),
    ).toBeOnTheScreen();
  });

  it("says nothing of it when there was nothing to put aside", async () => {
    await open(today);
    expect(screen.queryByText(/put aside/)).toBeNull();
  });
});

describe("the shelf on a phone", () => {
  const morning = new Date(2026, 11, 14, 9, 0).getTime();

  beforeEach(() => {
    jest.spyOn(Date, "now").mockReturnValue(morning);
    jest.mocked(liveDependencies).mockClear().mockImplementation(shelfAnswering(today)().editionOf);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.mocked(shownEdition).mockReturnValue(null);
  });

  async function openLive(fromEdition: boolean, reading: string | null): Promise<void> {
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ShelfScreen fromEdition={fromEdition} chosen={chosenFile(reading).chosen} />
      </SafeAreaProvider>,
    );
    await screen.findByRole("button", { name: /^The Morning Brief\./ });
  }

  it("keeps the Edition on screen for the Paper being read", async () => {
    jest.mocked(shownEdition).mockReturnValue({ ...fixtureBundle(), date: "2026-12-13" });
    await openLive(true, "morning-brief");
    expect(screen.getByRole("button", { name: /reading this one.*Sunday, 13 December:/ })).toBeOnTheScreen();
  });

  it("looks again after the reader's own delivery time, and not before", async () => {
    let comeBack: (state: AppStateStatus) => void = () => undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
      comeBack = handler;
      return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
    });
    await openLive(false, null);
    expect(liveDependencies).toHaveBeenCalledTimes(4);
    jest.mocked(Date.now).mockReturnValue(new Date(2026, 11, 15, 6, 29).getTime());
    await act(async () => comeBack("active"));
    expect(liveDependencies).toHaveBeenCalledTimes(4);
    jest.mocked(Date.now).mockReturnValue(new Date(2026, 11, 15, 6, 30).getTime());
    await act(async () => comeBack("active"));
    expect(liveDependencies).toHaveBeenCalledTimes(8);
  });
});
