import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, findEditionItem, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { dayEdition } from "@slowpaper/ui";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { rememberEdition, shownEdition } from "../edition/CurrentEdition";
import { showFullTexts } from "../edition/FullTexts";
import { ArticleScreen } from "./ArticleScreen";
import fixtureTexts from "../edition/FullTextsFixture.json";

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
const mockTextsStore = {
  read: jest.fn(async (): Promise<string | null> => null),
  write: jest.fn(async () => undefined),
};
jest.mock("../edition/SavedEdition", () => ({
  savedEditionStore: () => mockSavedStore,
  savedTextsStore: () => mockTextsStore,
}));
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

function article(storyKey: string): React.JSX.Element {
  return (
    <SafeAreaProvider initialMetrics={phone}>
      <ArticleScreen storyKey={storyKey} />
    </SafeAreaProvider>
  );
}

async function open(storyKey: string): Promise<void> {
  await render(article(storyKey));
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

  it("prints a story in Arabic from the right, and Slowpaper's own words from the left", async () => {
    const bundle = fixtureBundle();
    const [lead, ...rest] = bundle.edition.frontPage as [EditionBundle["edition"]["frontPage"][number]];
    const title = "الميناء يفتح من جديد";
    const frontPage = [{ ...lead, article: { ...lead.article, title } }, ...rest];
    rememberEdition({ ...bundle, edition: { ...bundle.edition, frontPage } });
    await open("lead");
    expect(screen.getByText(title)).toHaveStyle({ writingDirection: "rtl", textAlign: "right" });
    expect(screen.getByText("Read the full story at The Harbour Courier")).not.toHaveStyle({ textAlign: "right" });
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

    expect(screen.getByRole("header", { name: "Not in your latest paper" })).toBeOnTheScreen();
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
    expect(await screen.findByRole("button", { name: "Open your latest paper" })).toBeOnTheScreen();
  });

  it("says the story is not in the paper when the saved Edition cannot be read, and logs why", async () => {
    mockSavedStore.read.mockRejectedValueOnce(new Error("Disk full"));
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ArticleScreen storyKey="news-4" shown={() => null} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "Not in your latest paper" })).toBeOnTheScreen();
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("opens a story whole when its full text was saved with the Edition", async () => {
    mockSavedStore.read.mockResolvedValueOnce(JSON.stringify(fixture));
    mockTextsStore.read.mockResolvedValueOnce(JSON.stringify({ ...fixtureTexts, textsPath: fixture.textsPath }));
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ArticleScreen storyKey="lead" shown={() => null} />
      </SafeAreaProvider>,
    );
    expect(await screen.findByRole("header", { name: "Saltmere comes first" })).toBeOnTheScreen();
  });
});

describe("a story printed whole (spec 014)", () => {
  const standfirst = /^Eleven councils will pool their sea-defence budgets/;

  beforeEach(async () => {
    jest.clearAllMocks();
    rememberEdition(fixtureBundle());
    await show(fixtureTexts);
  });

  async function show(json: unknown, textsPath: string = fixture.textsPath): Promise<void> {
    await showFullTexts(
      { ...fixtureBundle(), textsPath },
      {
        textsStore: mockTextsStore,
        fetchTexts: async () => ({ kind: "fetched", json }),
        log: () => undefined,
        note: () => undefined,
      },
    );
  }

  it("goes on under the first lines, which are printed once, and has no button to the publisher", async () => {
    await open("lead");
    await nextFrame();

    expect(screen.getAllByText(standfirst)).toHaveLength(1);
    expect(screen.getByRole("header", { name: "Saltmere comes first" })).toBeOnTheScreen();
    expect(screen.getByText(/The first joint inspection is on 11 January/)).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /^Read the full story at/ })).toBeNull();
  });

  it("draws the start of a long story first, and the rest with its end on the next frame", async () => {
    await open("lead");
    expect(screen.getByRole("header", { name: "Saltmere comes first" })).toBeOnTheScreen();
    expect(screen.queryByText(/The first joint inspection/)).toBeNull();
    expect(screen.queryByRole("link", { name: "See it at The Harbour Courier" })).toBeNull();

    await nextFrame();
    expect(screen.getByText(/The first joint inspection/)).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "See it at The Harbour Courier" })).toBeOnTheScreen();
  });

  it("ends with where it first appeared, its licence, and what was left out", async () => {
    await open("lead");
    await nextFrame();
    expect(
      screen.getByText(
        "This story first appeared at The Harbour Courier. Its text is printed here in full, under CC BY 4.0. " +
          "The picture above can have other terms. Pictures inside the story are left out.",
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("link", { name: "CC BY 4.0" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(
      "https://creativecommons.org/licenses/by/4.0/",
      expect.objectContaining({ readerMode: false }),
    );
    await fireEvent.press(screen.getByRole("link", { name: "See it at The Harbour Courier" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(
      findEditionItem(fixtureBundle(), "lead")?.article.canonicalUrl as string,
      expect.objectContaining({ readerMode: true }),
    );
  });

  it("opens the story's own links, and says under the words when one needs a connection", async () => {
    await open("lead");
    await nextFrame();
    await fireEvent.press(screen.getByRole("link", { name: "published in full" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith("https://example.org/one-shore", expect.anything());

    jest.mocked(NetInfo.fetch).mockResolvedValueOnce(offline);
    await fireEvent.press(screen.getByRole("link", { name: "published in full" }));
    expect(screen.getAllByText("That page needs a connection. Try again when you’re online.")).toHaveLength(1);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);
  });

  it("names the author at the end", async () => {
    rememberEdition(bundleWithByline());
    await open("lead");
    await nextFrame();
    expect(screen.getByText(/^This story by Ida Pell first appeared at The Harbour Courier\./)).toBeOnTheScreen();
  });

  it("says nothing of a picture above when there is none", async () => {
    const bundle = fixtureBundle();
    bundle.edition.frontPage.forEach((item) => {
      item.article.imageUrl = null;
    });
    rememberEdition(bundle);
    await open("lead");
    await nextFrame();
    expect(screen.getByText(/^This story first appeared at/)).toBeOnTheScreen();
    expect(screen.queryByText(/The picture above/)).toBeNull();
  });

  it("changes nothing under a reader when the texts arrive, and prints the story whole the next time", async () => {
    await show({ version: 1, texts: {} }, "none-yet.json");
    await open("lead");
    await nextFrame();
    await act(() => show(fixtureTexts, "arrived.json"));
    await screen.rerender(article("lead"));
    expect(screen.getByRole("link", { name: /^Read the full story at/ })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Saltmere comes first" })).toBeNull();

    await screen.unmount();
    await open("lead");
    expect(screen.getByRole("header", { name: "Saltmere comes first" })).toBeOnTheScreen();
  });

  it("prints whole a headline the feed cut short", async () => {
    const whole = "Coastal towns agree a shared plan to hold back winter storms";
    const heading = { kind: "heading", runs: [{ text: whole }] };
    const { lead } = fixtureTexts.texts;
    await show({ version: 1, texts: { lead: { ...lead, blocks: [heading, ...lead.blocks] } } }, "headed.json");
    const bundle = fixtureBundle();
    bundle.edition.frontPage.forEach((item) => {
      item.article.title = "Coastal towns agree a shared plan…";
    });
    rememberEdition(bundle);
    await open("lead");
    expect(screen.getAllByRole("header", { name: whole })).toHaveLength(1);
  });

  it("opens an email address in the mail app, and says so when there is none", async () => {
    const email = { kind: "paragraph", runs: [{ text: "Write to us", url: "mailto:desk@example.org" }] };
    const { lead } = fixtureTexts.texts;
    await show({ version: 1, texts: { lead: { ...lead, blocks: [email] } } }, "email.json");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
    await open("lead");
    await fireEvent.press(screen.getByRole("link", { name: "Write to us" }));
    expect(openURL).toHaveBeenCalledWith("mailto:desk@example.org");
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();

    openURL.mockRejectedValueOnce(new Error("No app"));
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    await fireEvent.press(screen.getByRole("link", { name: "Write to us" }));
    expect(screen.getByText("No app on this device can write that email.")).toBeOnTheScreen();
  });

  it("leaves a story without a full text as it was", async () => {
    await open("news-4");
    expect(screen.getByRole("link", { name: "Read the full story at Valley Post" })).toBeOnTheScreen();
  });
});

describe("a story from its publisher's page (spec 024)", () => {
  const words = "The harbour wall held through the night, although the water stood higher than in any year since.";
  const standfirst = "Eleven councils will pool their sea-defence budgets";
  const page =
    `<html><head><meta name="author" content="Ida Pell"></head><body><article><p>${standfirst} this winter.</p>` +
    `${`<p>${words}</p>`.repeat(6)}<img src="a.jpg"><p>Read <a href="/plan">the plan</a>.</p></article></body></html>`;
  const button = { name: "Read the full story at The Harbour Courier" };
  const asking = "Getting the rest from The Harbour Courier…";
  let answer: (response: Response) => void = () => undefined;

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_READ_HERE = "1";
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    jest.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const bundle = fixtureBundle();
    const [lead, ...rest] = bundle.edition.frontPage as [EditionBundle["edition"]["frontPage"][number]];
    const frontPage = [{ ...lead, article: { ...lead.article, standfirst: `${standfirst}…` } }, ...rest];
    rememberEdition({ ...bundle, textsPath: null, edition: { ...bundle.edition, frontPage } });
    await showFullTexts(
      { ...bundle, textsPath: "none.json" },
      {
        textsStore: mockTextsStore,
        fetchTexts: async () => ({ kind: "fetched", json: { version: 1, texts: {} } }),
        log: () => undefined,
        note: () => undefined,
      },
    );
    mockTextsStore.write.mockClear();
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_READ_HERE;
  });

  async function openAndAsk(): Promise<void> {
    await open("lead");
    await nextFrame();
  }

  it("says where the rest comes from, then goes on under the first lines, to an honest end", async () => {
    await openAndAsk();
    expect(screen.getByText(asking)).toBeOnTheScreen();
    expect(screen.queryByRole("link", button)).toBeNull();

    await act(async () => answer(new Response(page)));
    expect(await screen.findByText(`${standfirst} this winter.`)).toBeOnTheScreen();
    expect(screen.getAllByText(new RegExp(`^${standfirst}`))).toHaveLength(1);
    expect(screen.queryByText(asking)).toBeNull();
    expect(screen.queryByRole("link", button)).toBeNull();
    expect(
      screen.getByText(
        "This story by Ida Pell first appeared at The Harbour Courier. Your phone fetched it from there for you, " +
          "and doesn’t keep it. Pictures inside the story are left out.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "See it at The Harbour Courier" })).toBeOnTheScreen();
    expect(mockTextsStore.write).not.toHaveBeenCalled();
    expect(mockSavedStore.write).not.toHaveBeenCalled();
  });

  it("names the licence that the page gives for its text, and opens it", async () => {
    await openAndAsk();
    const licence = "https://creativecommons.org/licenses/by-nd/4.0/";
    const footer = `<footer><a rel="license" href="${licence}">Our licence</a></footer></body>`;
    await act(async () => answer(new Response(page.replace("</body>", footer))));
    expect(
      await screen.findByText(/and doesn’t keep it\. Its text is under CC BY-ND 4\.0\. Pictures/),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "CC BY-ND 4.0" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(licence, expect.anything());
  });

  it("asks for the publisher's visit counter once, without a cookie, and only when the whole story is there", async () => {
    const bundle = shownEdition() as EditionBundle;
    const [lead, ...rest] = bundle.edition.frontPage as [EditionBundle["edition"]["frontPage"][number]];
    const article = { ...lead.article, canonicalUrl: "https://theconversation.com/the-wall-298620" };
    const edition = { ...bundle.edition, frontPage: [{ ...lead, article }, ...rest] };
    rememberEdition({ ...bundle, noWholeStories: [], edition });
    await openAndAsk();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    const counter = "https://counter.theconversation.com/content/298620/count";
    await act(async () => answer(new Response(page.replace("</body>", `<script src="${counter}"></script></body>`))));
    expect(await screen.findByText(`${standfirst} this winter.`)).toBeOnTheScreen();
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    expect(globalThis.fetch).toHaveBeenLastCalledWith(
      `${counter}.gif`,
      expect.objectContaining({ credentials: "omit" }),
    );
    await act(async () => answer(new Response("GIF89a")));
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it("gives the button when the story isn't free", async () => {
    await openAndAsk();
    await act(async () =>
      answer(new Response(page.replace("<body>", '<script>{"isAccessibleForFree":false}</script>'))),
    );
    expect(await screen.findByRole("link", button)).toBeOnTheScreen();
    expect(screen.queryByText(asking)).toBeNull();
    expect(screen.queryByText(words)).toBeNull();
  });

  it("gives the button at once, and asks nobody, for a publisher on the list and in a locked build", async () => {
    const bundle = shownEdition() as EditionBundle;
    rememberEdition({ ...bundle, noWholeStories: ["example.org"] });
    await open("lead");
    expect(screen.getByRole("link", button)).toBeOnTheScreen();
    await screen.unmount();

    delete process.env.EXPO_PUBLIC_READ_HERE;
    rememberEdition(bundle);
    await open("lead");
    expect(screen.getByRole("link", button)).toBeOnTheScreen();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("stops asking when the reader goes back", async () => {
    await openAndAsk();
    const { signal } = jest.mocked(globalThis.fetch).mock.calls[0]?.[1] as { signal: AbortSignal };
    await screen.unmount();
    expect(signal.aborted).toBe(true);
  });
});
