import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { Fact } from "@slowpaper/core";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

import { DidYouKnowInPaper } from "./DidYouKnowInPaper";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "dismiss" })) }));

const source = { name: "Octopus, Wikipedia", url: "https://example.org/octopus" };
const stock: Fact[] = [
  { title: "Three hearts", text: "An octopus has three hearts.", source },
  { title: "Steam under the street", text: "It opened today.", source, day: "01-10" },
];

async function print(date = "2027-01-02"): Promise<void> {
  await render(<DidYouKnowInPaper date={date} stock={stock} />);
}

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
    await print("2027-01-10");
    expect(screen.getByText("Steam under the street")).toBeOnTheScreen();
    expect(screen.getByText("Because of today’s date")).toBeOnTheScreen();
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
