import { describe, expect, it, jest } from "@jest/globals";
import { park, printParked, waitingLinks } from "@slowpaper/core";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { deviceHasNetwork } from "../app-shell/Network";
import { router } from "../app-shell/Router";
import { fileInMemory, storeInMemory } from "./ParkedFixture";
import { ParkedScreen } from "./ParkedScreen";
import { type ParkedStore, parkedStoreFrom } from "./ParkedStore";

jest.mock("./ParkedFile", () => ({ parkedFile: {} }));
jest.mock("../own/OwnPaperFile", () => ({ ownPaperFile: { readSync: () => null } }));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock("../app-shell/Network", () => ({ deviceHasNetwork: jest.fn(async () => true) }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "cancel" })) }));

const phone = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };
const at = new Date(2026, 11, 13, 20).getTime();

async function show(store: ParkedStore, readNewTitles = jest.fn(async () => undefined)) {
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <ParkedScreen store={store} readNewTitles={readNewTitles} />
    </SafeAreaProvider>,
  );
  return readNewTitles;
}

async function type(address: string): Promise<void> {
  await fireEvent.changeText(screen.getByLabelText("The address of a page"), address);
  await fireEvent.press(screen.getByRole("button", { name: "Park it" }));
}

function parking(store: ParkedStore, count: number): Promise<void> {
  return store.change((parked) =>
    Array.from({ length: count }, (_, index) => index + 1).reduce(
      (all, number) => park(all, { url: `https://nos.nl/${number}`, title: `Page ${number}`, at }),
      parked,
    ),
  );
}

describe("the parked pages", () => {
  it("start empty, and say so", async () => {
    await show(storeInMemory());
    expect(screen.getByRole("header", { name: "Parked pages" })).toBeOnTheScreen();
    expect(screen.getByText("Nothing is parked.")).toBeOnTheScreen();
    expect(screen.queryByText("Printed in the last 30 days")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it("tell about the share button only where there is one", async () => {
    const line = "You can also share a page to Slowpaper from Safari and most other apps.";
    await render(
      <SafeAreaProvider initialMetrics={phone}>
        <ParkedScreen store={storeInMemory()} hasShareButton />
      </SafeAreaProvider>,
    );
    expect(screen.getByText(line)).toBeOnTheScreen();
    await screen.unmount();
    await show(storeInMemory());
    expect(screen.queryByText(line)).toBeNull();
  });

  it("take a pasted address for the next paper, and then look for its title", async () => {
    const store = storeInMemory();
    const readNewTitles = await show(store);
    await type("Read this: https://nos.nl/a.");
    expect(waitingLinks(store.current())).toMatchObject([{ url: "https://nos.nl/a", needsTitle: true }]);
    expect(readNewTitles).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Parked for your next paper.")).toBeOnTheScreen();
    expect(screen.getByLabelText("The address of a page").props.value).toBe("");
    expect(screen.getByText("nos.nl/a")).toBeOnTheScreen();
  });

  it("say what is wrong with something that is no address, and leave it there", async () => {
    const store = storeInMemory();
    const readNewTitles = await show(store);
    await type("hello");
    expect(screen.getByText(/^That isn’t the address of one web page\./)).toBeOnTheScreen();
    expect(screen.getByLabelText("The address of a page").props.value).toBe("hello");
    await type("   ");
    expect(store.current().links).toEqual([]);
    expect(readNewTitles).not.toHaveBeenCalled();
  });

  it("say when the phone couldn't save one, and keep the address in the field", async () => {
    const said = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const full = { ...fileInMemory(), write: async () => Promise.reject(new Error("Full")) };
    await show(parkedStoreFrom(full, jest.fn()));
    await type("nos.nl");
    expect(screen.getByText(/^That couldn’t be saved on this device/)).toBeOnTheScreen();
    expect(screen.getByLabelText("The address of a page").props.value).toBe("nos.nl");
    expect(said).toHaveBeenCalled();
    said.mockRestore();
  });

  it("can be taken out, and say that a paper prints ten when more wait", async () => {
    const store = storeInMemory();
    await parking(store, 11);
    await show(store);
    expect(screen.getByText("A paper prints 10 of them at most, the oldest first.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Take out: Page 3" }));
    expect(screen.queryByText("Page 3")).toBeNull();
    expect(screen.queryByText(/^A paper prints 10/)).toBeNull();
  });

  it("can be printed again after their paper", async () => {
    const store = storeInMemory();
    await parking(store, 2);
    await store.change((parked) => printParked(parked, { date: "2026-12-14" }));
    await show(store);
    expect(screen.getByRole("header", { name: "Printed in the last 30 days" })).toBeOnTheScreen();
    expect(screen.getAllByText("nos.nl. Printed on Monday, 14\u00A0December.")).toHaveLength(2);
    await fireEvent.press(screen.getByRole("button", { name: "Print again: Page 2" }));
    expect(waitingLinks(store.current())).toMatchObject([{ title: "Page 2" }]);
  });

  it("open in the browser, and say so when they can't", async () => {
    const store = storeInMemory();
    await parking(store, 1);
    await show(store);
    const row = screen.getByRole("button", { name: /^Page 1\. nos\.nl/ });
    await fireEvent.press(row);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      "https://nos.nl/1",
      expect.objectContaining({ readerMode: true }),
    );
    (deviceHasNetwork as jest.MockedFunction<typeof deviceHasNetwork>).mockResolvedValueOnce(false);
    await fireEvent.press(row);
    expect(screen.getByText("That page needs a connection. Try again when you’re online.")).toBeOnTheScreen();
  });
});
