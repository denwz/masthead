import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { Fact } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

import { backPageInMemory } from "../back-page/BackPageFixture";
import type { BackPageStore } from "../back-page/BackPageStore";
import { stockFrom } from "../back-page/Stock";
import { stockOf } from "../back-page/StockFixture";
import { DidYouKnowInPaper } from "./DidYouKnowInPaper";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "dismiss" })) }));

const source = { name: "Octopus, Wikipedia", url: "https://example.org/octopus" };
const stock: Fact[] = [
  { id: "three-hearts", title: "Three hearts", text: "An octopus has three hearts.", source },
  { id: "steam", title: "Steam under the street", text: "It opened today.", source, day: "01-10" },
  { id: "three-rings", title: "Three rings", text: "A planet has rings.", source, subject: "space" },
];

type Printed = Parameters<typeof DidYouKnowInPaper>[0]["bundle"];

async function print(given: Partial<Printed> = {}, store = backPageInMemory()): Promise<BackPageStore> {
  const bundle = { date: "2027-01-02", paper: fixture.paper as Printed["paper"], withdrawnFacts: [], ...given };
  await render(<DidYouKnowInPaper bundle={bundle} store={store} stock={stockOf(stock)} />);
  return store;
}

const withSpace: Partial<Printed> = {
  paper: { ...(fixture.paper as Printed["paper"]), sections: [{ id: "space", name: "Space" }] },
};

describe("DidYouKnowInPaper", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("says why the fact is here, and that an AI wrote it", async () => {
    await print();
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
    expect(screen.getByText("For everybody, today")).toBeOnTheScreen();
    expect(screen.getByText("Written by Claude, an AI, from this page:")).toBeOnTheScreen();
  });

  it("gives the date as the reason for a fact of the day", async () => {
    await print({ date: "2027-01-10" });
    expect(screen.getByText("Steam under the street")).toBeOnTheScreen();
    expect(screen.getByText("Because of today’s date")).toBeOnTheScreen();
  });

  it("names the reader's Section as the reason for a fact about its subject", async () => {
    await print(withSpace);
    expect(screen.getByText("Three rings")).toBeOnTheScreen();
    expect(screen.getByText("Because Space is in your paper")).toBeOnTheScreen();
  });

  it("prints a fact for everybody when the reader gave the Section another name", async () => {
    await print({ paper: { ...(fixture.paper as Printed["paper"]), sections: [{ id: "space", name: "Football" }] } });
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
  });

  it("keeps each paper's own fact when the reader goes from one to another and back", async () => {
    const store = await print(withSpace);
    await screen.unmount();
    await print({ paper: { ...(fixture.paper as Printed["paper"]), id: "world-desk" } }, store);
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
    await screen.unmount();
    await print(withSpace, store);
    expect(screen.getByText("Three rings")).toBeOnTheScreen();
  });

  it("keeps the fact of a paper that is opened again, and brings another the next day", async () => {
    const store = await print(withSpace);
    expect(store.current().facts).toEqual({ "three-rings": "2027-01-02" });
    await screen.unmount();
    await print(withSpace, store);
    expect(screen.getByText("Three rings")).toBeOnTheScreen();
    await screen.unmount();
    await print({ ...withSpace, date: "2027-01-03" }, store);
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
    expect(store.current().facts).toEqual({ "three-rings": "2027-01-02", "three-hearts": "2027-01-03" });
  });

  it("doesn't answer when another tab keeps the fact of the next day's paper, or the two would never stop", async () => {
    const store = backPageInMemory();
    const keepFact = jest.spyOn(store, "keepFact");
    await print({}, store);
    expect(keepFact).toHaveBeenCalledTimes(1);
    await act(async () => store.keepFact(fixture.paper.id, { date: "2027-01-03", factId: "steam" }));
    expect(keepFact).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
  });

  it("waits for the file with the facts before it chooses", async () => {
    let come = (_text: string): void => undefined;
    const later = (): Promise<string> => new Promise((resolve) => (come = resolve));
    const coming = stockFrom<Fact[]>("The facts", { now: () => null, later }, JSON.parse);
    const store = backPageInMemory();
    const bundle = { date: "2027-01-02", withdrawnFacts: [], paper: fixture.paper as Printed["paper"], ...withSpace };
    await render(<DidYouKnowInPaper bundle={bundle} store={store} stock={coming} />);
    expect(screen.queryByText("Three rings")).toBeNull();
    expect(store.current().facts).toEqual({});
    await act(async () => come(JSON.stringify(stock)));
    expect(await screen.findByText("Three rings")).toBeOnTheScreen();
    expect(store.current().facts).toEqual({ "three-rings": "2027-01-02" });
  });

  it("prints no fact that was withdrawn", async () => {
    await print({ ...withSpace, withdrawnFacts: ["three-rings"] });
    expect(screen.queryByText("Three rings")).toBeNull();
    expect(screen.getByText("Three hearts")).toBeOnTheScreen();
  });

  it("opens the source inside the app, and says when it didn't open", async () => {
    const open = jest.mocked(WebBrowser.openBrowserAsync);
    await print();
    await fireEvent.press(screen.getByRole("link", { name: "Octopus, Wikipedia" }));
    expect(open).toHaveBeenLastCalledWith("https://example.org/octopus", expect.anything());
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    open.mockRejectedValueOnce(new Error("No browser"));
    await fireEvent.press(screen.getByRole("link", { name: "Octopus, Wikipedia" }));
    expect(await screen.findByText("That page didn’t open. Try again in a moment.")).toBeOnTheScreen();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("starts an email about the fact, and gives the address on a phone without a mail app", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
    await print();
    await fireEvent.press(screen.getByRole("link", { name: "Something wrong?" }));
    expect(openURL).toHaveBeenCalledWith("mailto:editor@slowpaper.app?subject=Did%20you%20know%3A%20Three%20hearts");
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    openURL.mockRejectedValueOnce(new Error("No mail app"));
    await fireEvent.press(screen.getByRole("link", { name: "Something wrong?" }));
    expect(await screen.findByText(/Our address is editor@slowpaper\.app/)).toBeOnTheScreen();
  });
});
