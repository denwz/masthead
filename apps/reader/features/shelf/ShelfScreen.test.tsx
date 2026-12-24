import { describe, expect, it, jest } from "@jest/globals";
import { parseEditionBundle, printShelf, starterPapers } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { FetchedJson } from "../edition/EditionSource";
import { type OwnPaperStore, ownPaperStoreFrom } from "../own/OwnPaperStore";
import { chosenPaperFrom } from "./ChosenPaper";
import type { ShelfDependencies } from "./OpenShelf";
import { datedWhereRead, ShelfScreen } from "./ShelfScreen";
import { offlineLine } from "./ShelfWords";

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));
jest.mock("./ChosenPaperFile", () => ({ chosenPaperFile: { readSync: () => null, write: async () => undefined } }));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

/** Monday 14 December 2026, the fixture Edition's day. */
const onTheFixturesDay = (): number => new Date(2026, 11, 14, 9, 0).getTime();

function fixtureShelf(): unknown {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return printShelf(starterPapers, new Map([["morning-brief", parsed.bundle]]), null);
}

function shelfAnswering(fetched: FetchedJson | Promise<FetchedJson>): () => ShelfDependencies {
  const deps: ShelfDependencies = {
    fetchShelf: () => Promise.resolve(fetched),
    storeFor: () => ({ read: async () => null, write: async () => undefined }),
    log: () => undefined,
    note: () => undefined,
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
  fetched: FetchedJson | Promise<FetchedJson>,
  {
    fromEdition = false,
    reading = null,
    own,
  }: { fromEdition?: boolean; reading?: string | null; own?: OwnPaperStore } = {},
) {
  const { chosen, written } = chosenFile(reading);
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <ShelfScreen
        fromEdition={fromEdition}
        dependencies={shelfAnswering(fetched)}
        chosen={chosen}
        now={onTheFixturesDay}
        own={own}
      />
    </SafeAreaProvider>,
  );
  return { chosen, written };
}

const today: FetchedJson = { kind: "fetched", json: fixtureShelf() };

describe("a front page's date", () => {
  const frontPage = {
    date: "2026-12-20",
    cutoff: Date.UTC(2026, 11, 20, 18, 5),
    lead: { headline: "Ferries return", standfirst: null, source: "The Courier", imageUrl: null },
    next: [],
  };

  it("is the day its Edition was cut off where the reader is (spec 010, item 5)", () => {
    expect(datedWhereRead(frontPage, "Australia/Sydney").date).toBe("2026-12-21");
    expect(datedWhereRead(frontPage, "Europe/London").date).toBe("2026-12-20");
  });

  it("stays as printed on a shelf from before front pages carried their cutoff", () => {
    expect(datedWhereRead({ ...frontPage, cutoff: null }, "Australia/Sydney").date).toBe("2026-12-20");
  });
});

describe("Pick your paper", () => {
  it("shows only the heading and its line while the shelf is on its way", async () => {
    await open(new Promise<FetchedJson>(() => undefined));
    expect(screen.getByRole("header", { name: "Pick your paper" })).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Four papers, printed this morning. Pick one to start; you can change it at the end of any edition.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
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
    await open({ kind: "offline", cause: new TypeError("Network request failed") });
    expect(await screen.findByText(offlineLine)).toBeOnTheScreen();
    expect((await screen.findAllByRole("button")).map((page) => page.props.accessibilityLabel)).toEqual(
      starterPapers.map((paper) => `${paper.name}. ${paper.description}`),
    );
  });

  it("shows names and descriptions under the usual line when the shelf fails", async () => {
    await open({ kind: "failed", reason: "answered 503" });
    expect(await screen.findAllByRole("button")).toHaveLength(4);
    expect(screen.queryByText(offlineLine)).toBeNull();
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
      screen.getByText("Your own paper couldn’t be read, so it was put aside on this phone. Pick a paper to read."),
    ).toBeOnTheScreen();
  });

  it("says nothing of it when there was nothing to put aside", async () => {
    await open(today);
    expect(screen.queryByText(/put aside/)).toBeNull();
  });
});
