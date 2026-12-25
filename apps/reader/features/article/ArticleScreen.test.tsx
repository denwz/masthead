import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { dayEdition } from "@slowpaper/ui";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { rememberEdition, shownEdition } from "../edition/CurrentEdition";
import { ArticleScreen } from "./ArticleScreen";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "dismiss" })) }));
jest.mock("../app-shell/Router", () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
  useFocusEffect: jest.fn(),
  Link: { AppleZoomTarget: ({ children }: { children: React.ReactNode }) => children },
}));
jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { configure: jest.fn(), fetch: jest.fn(async () => ({ isConnected: true })) },
}));
const mockSavedStore = {
  read: jest.fn(async (): Promise<string | null> => null),
  write: jest.fn(async () => undefined),
};
jest.mock("../edition/SavedEdition", () => ({ savedEditionStore: () => mockSavedStore }));
jest.mock("../shelf/ChosenPaper", () => ({
  chosenPaper: { current: () => ({ id: "morning-brief", name: "The Morning Brief" }) },
}));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

function fixtureBundle(): EditionBundle {
  const parsed = parseEditionBundle(JSON.parse(JSON.stringify(fixture)));
  if (!parsed.ok) {
    throw new Error("The fixture Edition does not parse");
  }
  return parsed.bundle;
}

/** The fixture with a byline and a cut-short standfirst on the lead, as real feeds give them. */
function bundleWithByline(): EditionBundle {
  const bundle = fixtureBundle();
  const [lead, ...rest] = bundle.edition.frontPage;
  if (lead === undefined) {
    throw new Error("The fixture has no lead");
  }
  const article = {
    ...lead.article,
    byline: "Ida Pell",
    standfirst: "Eleven councils will pool [...]",
    excerptTruncated: true,
  };
  return { ...bundle, edition: { ...bundle.edition, frontPage: [{ ...lead, article }, ...rest] } };
}

async function open(storyKey: string): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <ArticleScreen storyKey={storyKey} />
    </SafeAreaProvider>,
  );
}

/** Frames run only when a test asks, so the picture's frame never lands outside act(). */
let frames: FrameRequestCallback[] = [];

async function nextFrame(): Promise<void> {
  const due = frames;
  frames = [];
  await act(async () => {
    due.forEach((frame) => frame(performance.now()));
  });
}

beforeEach(() => {
  frames = [];
  jest.spyOn(globalThis, "requestAnimationFrame").mockImplementation((frame) => frames.push(frame));
  jest.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const connected = { isConnected: true } as NetInfoState;
const offline = { isConnected: false } as NetInfoState;

describe("ArticleScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    rememberEdition(fixtureBundle());
  });

  it("prints a picture story from the Edition on screen, under the way back", async () => {
    await open("lead");

    expect(screen.getByRole("button", { name: "Back to The Morning Brief" })).toBeOnTheScreen();
    expect(
      screen.getByRole("header", { name: "Coastal towns agree a shared plan to hold back winter storms" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("image", { name: "Coastal towns agree a shared plan to hold back winter storms" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("The Harbour Courier")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Read the full story at The Harbour Courier" })).toBeOnTheScreen();
  });

  it("draws the text and the picture's well first, and the picture on the next frame", async () => {
    await open("lead");
    expect(screen.getByText("The Harbour Courier")).toBeOnTheScreen();
    expect(screen.queryByTestId("article-picture", { includeHiddenElements: true })).toBeNull();

    await nextFrame();
    expect(screen.getByTestId("article-picture", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("prints the byline, and a cut-short standfirst with one ellipsis", async () => {
    rememberEdition(bundleWithByline());
    await open("lead");

    expect(screen.getByText("Ida Pell")).toBeOnTheScreen();
    expect(screen.getByText("Eleven councils will pool…")).toBeOnTheScreen();
  });

  it("prints a brief with no picture and no standfirst", async () => {
    await open("news-4");

    expect(screen.getByRole("header", { name: "Ferry timetable changes for the holidays" })).toBeOnTheScreen();
    expect(screen.queryByRole("image")).toBeNull();
    expect(screen.getByRole("link", { name: "Read the full story at Valley Post" })).toBeOnTheScreen();
  });

  it("opens the publisher's page in Safari Reader, in the paper's colours", async () => {
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce(connected);
    await open("lead");
    await fireEvent.press(screen.getByRole("link", { name: "Read the full story at The Harbour Courier" }));

    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\//), {
      readerMode: true,
      controlsColor: dayEdition.accent,
      toolbarColor: dayEdition.paper,
      dismissButtonStyle: "close",
    });
    expect(screen.queryByText(/Try again/)).toBeNull();
  });

  it("says the full story needs a connection when offline, and opens nothing", async () => {
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce(offline);
    await open("lead");
    await fireEvent.press(screen.getByRole("link", { name: "Read the full story at The Harbour Courier" }));

    expect(screen.getByText("The full story needs a connection. Try again when you’re online.")).toBeOnTheScreen();
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it("says so when the publisher's page does not open, and stays on the story", async () => {
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce(connected);
    jest.mocked(WebBrowser.openBrowserAsync).mockRejectedValueOnce(new Error("No browser"));
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await open("lead");
    await fireEvent.press(screen.getByRole("link", { name: "Read the full story at The Harbour Courier" }));

    expect(screen.getByText("The publisher’s page didn’t open. Try again in a moment.")).toBeOnTheScreen();
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it('offers "Why is this here?" after the primary action, as a link to the story\'s explanation', async () => {
    await open("news-3");
    const links = screen.getAllByRole("link");
    expect(links.at(-1)).toHaveAccessibleName("Why is this here?");
    await fireEvent.press(screen.getByRole("link", { name: "Why is this here?" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/why/[key]", params: { key: "news-3" } });
  });

  it("goes back to the Edition", async () => {
    await open("lead");
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Morning Brief" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("says a story the paper does not hold is not in today's paper, with the way back", async () => {
    await open("not-a-story");

    expect(screen.getByRole("header", { name: "Not in today’s paper" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Morning Brief" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("opens the Edition from a missing story when there is nothing to go back to", async () => {
    jest.mocked(router.canGoBack).mockReturnValueOnce(false);
    await open("not-a-story");
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Morning Brief" }));
    expect(router.replace).toHaveBeenCalledWith("/");
  });
});

describe("ArticleScreen opened from a link, before the Edition is printed", () => {
  it("reads the story from the saved Edition", async () => {
    mockSavedStore.read.mockResolvedValueOnce(JSON.stringify({ ...fixture, date: "2026-12-15" }));
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ArticleScreen storyKey="news-4" shown={() => null} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "Ferry timetable changes for the holidays" })).toBeOnTheScreen();
    // Kept in memory, so the story's explanation opens from it without reading the file again.
    expect(shownEdition()?.date).toBe("2026-12-15");
  });

  it("says the story is not in the paper when nothing is saved", async () => {
    mockSavedStore.read.mockResolvedValueOnce(null);
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ArticleScreen storyKey="news-4" shown={() => null} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("button", { name: "Open today’s paper" })).toBeOnTheScreen();
  });

  it("says the story is not in the paper when the saved Edition cannot be read, and logs why", async () => {
    mockSavedStore.read.mockRejectedValueOnce(new Error("Disk full"));
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ArticleScreen storyKey="news-4" shown={() => null} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "Not in today’s paper" })).toBeOnTheScreen();
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});
