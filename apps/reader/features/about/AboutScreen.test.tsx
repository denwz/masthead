import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { AboutScreen } from "./AboutScreen";

jest.mock("../app-shell/Router", () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "dismiss" })) }));

const phoneMetrics = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};
const address = "editor@slowpaper.app";

async function openAbout(): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phoneMetrics}>
      <AboutScreen appVersion="1.0.0" iosVersion="27.1" />
    </SafeAreaProvider>,
  );
}

describe("AboutScreen", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.mocked(router.push).mockClear();
    jest.mocked(router.back).mockClear();
  });

  it("shows the name, the address, the links, the typefaces and the version", async () => {
    await openAbout();
    expect(screen.getByRole("header", { name: "Slowpaper" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Write to the editor" })).toBeOnTheScreen();
    expect(screen.getAllByRole("link")).toEqual([
      screen.getByRole("link", { name: address }),
      screen.getByRole("link", { name: "Privacy policy" }),
      screen.getByRole("link", { name: "Terms of use" }),
      screen.getByRole("link", { name: "Open-source licences" }),
    ]);
    expect(
      screen.getByText("Set in UnifrakturMaguntia, Newsreader, Source Serif and Libre Franklin."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Version 1.0.0")).toBeOnTheScreen();
  });

  it("opens an email to the editor that holds the app and iOS versions and nothing else", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await openAbout();
    await fireEvent.press(screen.getByRole("link", { name: address }));
    const [url] = openURL.mock.calls[0] as [string];
    const [to, query] = url.split("?") as [string, string];
    expect(to).toBe(`mailto:${address}`);
    expect(query.split("&")).toHaveLength(1);
    expect(decodeURIComponent(query)).toBe("body=\n\n\nSlowpaper 1.0.0, iOS 27.1");
  });

  it("lets the address be copied at any time, because iOS can open Mail without an account and say nothing", async () => {
    await openAbout();
    expect(screen.getByText(address).props.selectable).toBe(true);
    expect(screen.getByText(/Press and hold the address to copy it\.$/)).toBeOnTheScreen();
  });

  it("says so when no mail app is set up, and keeps the address to copy", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("Unable to open URL"));
    jest.spyOn(console, "info").mockImplementation(() => undefined);
    await openAbout();
    expect(screen.queryByText(/no mail app/)).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: address }));
    expect(
      await screen.findByText("This device has no mail app set up. Press and hold the address to copy it."),
    ).toBeOnTheScreen();
    expect(screen.getByText(address).props.selectable).toBe(true);
  });

  it("opens the privacy policy and the terms in the app's browser, and says when one didn't open", async () => {
    const openBrowser = jest.mocked(WebBrowser.openBrowserAsync);
    await openAbout();
    await fireEvent.press(screen.getByRole("link", { name: "Privacy policy" }));
    expect(openBrowser).toHaveBeenLastCalledWith("https://slowpaper.app/privacy", expect.anything());
    await fireEvent.press(screen.getByRole("link", { name: "Terms of use" }));
    expect(openBrowser).toHaveBeenLastCalledWith("https://slowpaper.app/terms", expect.anything());

    jest.spyOn(console, "error").mockImplementation(() => undefined);
    openBrowser.mockRejectedValueOnce(new Error("No browser"));
    await fireEvent.press(screen.getByRole("link", { name: "Privacy policy" }));
    expect(await screen.findByText("That page didn’t open. Try again in a moment.")).toBeOnTheScreen();
  });

  it("opens the licences", async () => {
    await openAbout();
    await fireEvent.press(screen.getByRole("link", { name: "Open-source licences" }));
    expect(router.push).toHaveBeenCalledWith("/licences");
  });

  it("goes back on Done and on the escape gesture, or to the paper when a link opened it", async () => {
    await openAbout();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    await fireEvent(screen.getByTestId("about"), "accessibilityEscape");
    expect(router.back).toHaveBeenCalledTimes(2);
    jest.mocked(router.canGoBack).mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(router.replace).toHaveBeenCalledWith("/");
  });
});
