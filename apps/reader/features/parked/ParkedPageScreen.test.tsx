import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { park, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { rememberEdition } from "../edition/CurrentEdition";
import { ParkedInPaper } from "./ParkedInPaper";
import { storeInMemory } from "./ParkedFixture";
import { pageKey } from "./PageToRead";
import { ParkedPageScreen } from "./ParkedPageScreen";
import { ParkedScreen } from "./ParkedScreen";
import type { ParkedStore } from "./ParkedStore";

jest.mock("./ParkedFile", () => ({ parkedFile: {} }));
jest.mock("../own/OwnPaperFile", () => ({ ownPaperFile: { readSync: () => null } }));
jest.mock("../shelf/ChosenPaper", () => ({
  chosenPaper: { current: () => ({ id: "morning-brief", name: "The Morning Brief" }) },
}));
jest.mock("../app-shell/Router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  Redirect: jest.fn(() => null),
  Link: { AppleZoomTarget: ({ children }: { children: React.ReactNode }) => children },
}));
jest.mock("../app-shell/Network", () => ({ deviceHasNetwork: jest.fn(async () => true) }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "cancel" })) }));

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, left: 0, right: 0, bottom: 34 } };
const url = "https://www.courier.example/tides?day=14&q=high%20water";
const summary = "The harbour wall held through the night.";
const sentence = "The water stood higher than in any year since the war, and nobody in the town slept.";
const page = `<html><body><article><p>${summary}</p>${Array.from(
  { length: 8 },
  (_, hour) => `<p>${sentence} That was hour ${hour}.</p>`,
).join("")}</article></body></html>`;

async function parkedStoreWith(address = url): Promise<ParkedStore> {
  const store = storeInMemory();
  await store.change((parked) =>
    park(parked, { url: address, title: "The wall held", summary, at: new Date(2026, 11, 13, 20).getTime() }),
  );
  return store;
}

function show(element: React.JSX.Element): Promise<unknown> {
  return Promise.resolve(render(<SafeAreaProvider initialMetrics={phone}>{element}</SafeAreaProvider>));
}

/** Opens what the last tap asked the router for. */
async function openAsked(store: ParkedStore): Promise<void> {
  const [asked] = jest.mocked(router.push).mock.lastCall as [
    { pathname: string; params: { page: string; from: string } },
  ];
  expect(asked.pathname).toBe("/parked-page");
  expect(decodeURIComponent(asked.params.page)).toBe(asked.params.page);
  await screen.unmount();
  await show(<ParkedPageScreen {...asked.params} store={store} />);
}

describe("a parked page, read in the paper (spec 024)", () => {
  const fetchBefore = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_READ_HERE = "1";
    globalThis.fetch = jest.fn(async () => new Response(page)) as typeof fetch;
    const edition = parseEditionBundle(fixture);
    if (edition.ok) {
      rememberEdition(edition.bundle);
    }
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_READ_HERE;
    globalThis.fetch = fetchBefore;
  });

  it("opens from the paper, whole, with its summary printed once and an honest end", async () => {
    const store = await parkedStoreWith();
    await show(<ParkedInPaper link={store.current().links[0]!} store={store} />);
    await fireEvent.press(screen.getByRole("link", { name: /^The wall held/ }));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    await openAsked(store);
    expect(await screen.findByText(`${sentence} That was hour 7.`)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "The wall held" })).toBeOnTheScreen();
    expect(screen.getByText("Parked on Sunday, 13\u00A0December")).toBeOnTheScreen();
    expect(screen.getAllByText(summary)).toHaveLength(1);
    expect(
      screen.getByText(/^This page is from courier\.example\. Your phone fetched it from there/),
    ).toBeOnTheScreen();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "Back to The Morning Brief" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("names the site where the page was in the end, for a link that ran through a counting address", async () => {
    const onward = new Response(null, { status: 302, headers: { location: "https://courier.example/tides" } });
    globalThis.fetch = jest.fn(async (address) =>
      String(address).includes("click.") ? onward : new Response(page),
    ) as typeof fetch;
    const store = await parkedStoreWith("https://click.letters.example/x/1");
    await show(<ParkedPageScreen page={pageKey("https://click.letters.example/x/1")} from="list" store={store} />);
    expect(await screen.findByText(/^This page is from courier\.example\./)).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "See it at courier.example" })).toBeOnTheScreen();
  });

  it("opens the page that was tapped when another's address differs by one sign", async () => {
    const store = await parkedStoreWith("https://courier.example/a_b");
    const other = "https://courier.example/a-b";
    await store.change((parked) => park(parked, { url: other, title: "Another page", at: Date.now() }));
    await show(<ParkedPageScreen page={pageKey(other)} store={store} />);
    expect(screen.getByRole("header", { name: "Another page" })).toBeOnTheScreen();
  });

  it("opens from the list, and keeps a button to what the paper can't show", async () => {
    globalThis.fetch = jest.fn(async () => new Response("<html><body><video></video></body></html>")) as typeof fetch;
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    const store = await parkedStoreWith();
    await show(<ParkedScreen store={store} readNewTitles={async () => undefined} />);
    await fireEvent.press(screen.getByRole("button", { name: /^The wall held/ }));
    await openAsked(store);
    await fireEvent.press(await screen.findByRole("link", { name: "Open it at courier.example" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(url, expect.objectContaining({ readerMode: true }));
    expect(screen.getByText(summary)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to parked pages" })).toBeOnTheScreen();
  });

  it.each([
    ["a publisher on the list", "https://theconversation.com/the-wall-1", "1"],
    ["a locked build", url, undefined],
  ])("goes straight to the site of %s, and asks nobody", async (_, address, lock) => {
    process.env.EXPO_PUBLIC_READ_HERE = lock ?? "";
    const store = await parkedStoreWith(address);
    await show(<ParkedInPaper link={store.current().links[0]!} store={store} />);
    await act(async () => fireEvent.press(screen.getByRole("link", { name: /^The wall held/ })));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(address, expect.anything());
    expect(router.push).not.toHaveBeenCalled();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("leaves room for the status bar in the paper, and none in the sheet of the list", async () => {
    const store = await parkedStoreWith();
    const top = (): unknown =>
      StyleSheet.flatten(screen.getByTestId("parked-page").props.contentContainerStyle).paddingTop;
    await show(<ParkedPageScreen page={pageKey(url)} from="paper" store={store} />);
    expect(top()).toBe(62);
    await screen.unmount();
    await show(<ParkedPageScreen page={pageKey(url)} from="list" store={store} />);
    expect(top()).toBeLessThan(62);
  });

  it("opens nothing that isn't parked, whoever links to it", async () => {
    await show(<ParkedPageScreen page="https-elsewhere-example-" store={await parkedStoreWith()} />);
    expect(screen.queryByTestId("parked-page")).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
