import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ownPaperVersion, paperOfSubjects } from "@slowpaper/core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { router } from "../app-shell/Router";
import { type OwnPaperStore, ownPaperStoreFrom } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaperFrom } from "../shelf/ChosenPaper";
import { FirstPaperScreen } from "./FirstPaperScreen";

jest.mock("../own/OwnPaperFile", () => ({ ownPaperFile: { readSync: () => null } }));
jest.mock("../shelf/ChosenPaperFile", () => ({ chosenPaperFile: { readSync: () => null } }));
jest.mock("../app-shell/Network", () => ({ deviceHasNetwork: jest.fn() }));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn() } }));

const noLog = (): void => undefined;

function phoneWith(text: string | null = null) {
  const written: string[] = [];
  const write = jest.fn(async (value: string): Promise<void> => {
    written.push(value);
  });
  const own = ownPaperStoreFrom({ readSync: () => text, write, keepAside: noLog }, noLog);
  const chosen = chosenPaperFrom({ readSync: () => null, write: async () => undefined }, noLog, own);
  return { own, chosen, write };
}

async function open({ own, chosen }: { own: OwnPaperStore; chosen: ChosenPaper }, isOnline = true): Promise<void> {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 402, height: 874 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FirstPaperScreen own={own} chosen={chosen} hasNetwork={async () => isOnline} />
    </SafeAreaProvider>,
  );
}

const print = async (): Promise<void> => {
  await fireEvent.press(screen.getByRole("button", { name: "Print my paper" }));
};
const tap = async (subject: string): Promise<void> => {
  await fireEvent.press(screen.getByRole("checkbox", { name: subject }));
};

beforeEach(() => {
  AppState.currentState = "active";
});

describe("a new reader's first page (spec 021, step 6)", () => {
  it("makes a paper of their own with one tap, and opens it", async () => {
    const phone = phoneWith();
    await open(phone);
    await print();
    await waitFor(() => expect(phone.chosen.current()).toEqual({ id: "yours", name: "Slowpaper" }));
    expect(phone.own.current()?.paper.sections.map((section) => section.name)).toEqual(["World", "Arts", "History"]);
    expect(phone.write).toHaveBeenCalledTimes(1);
  });

  it("prints the subjects the reader ticked, and waits for one", async () => {
    const phone = phoneWith();
    await open(phone);
    for (const subject of ["World", "Arts", "History"]) {
      await tap(subject);
    }
    expect(screen.getByRole("button", { name: "Print my paper" })).toBeDisabled();
    await tap("Space");
    expect(screen.getByRole("checkbox", { name: "Space", checked: true })).toBeOnTheScreen();
    await print();
    await waitFor(() => expect(phone.own.current()?.paper.sections.map((section) => section.id)).toEqual(["space"]));
  });

  it("keeps the name on one line where the page is too narrow for its full size", async () => {
    await open(phoneWith());
    const name = screen.getByRole("header", { name: "Slowpaper" });
    const copies = screen.getAllByText("Slowpaper", { includeHiddenElements: true });
    const full = StyleSheet.flatten(name.props.style).fontSize as number;
    const wide = (width: number): object => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } });
    await fireEvent(copies[0] as typeof name, "layout", wide(320));
    await fireEvent(name.parent?.parent as typeof name, "layout", wide(280));
    const fitted = screen.getByRole("header", { name: "Slowpaper" });
    expect(fitted.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(fitted.props.style).fontSize).toBeCloseTo((full * 0.98 * 280) / 320);
  });

  it("says so when the phone can't save it, and prints on another try", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(noLog);
    const phone = phoneWith();
    phone.write.mockRejectedValueOnce(new Error("The phone is full"));
    await open(phone);
    await print();
    expect(await screen.findByText(/couldn’t be saved on this device/)).toBeOnTheScreen();
    expect(phone.chosen.current()).toBeNull();
    await print();
    await waitFor(() => expect(phone.chosen.current()?.id).toBe("yours"));
    error.mockRestore();
  });

  it("opens the reader's own paper when that could not be read at first", async () => {
    const kept = JSON.stringify({ version: ownPaperVersion, ...paperOfSubjects(["history"]) });
    let isReadable = false;
    const readSync = (): string => {
      if (!isReadable) {
        throw new Error("Not yet");
      }
      return kept;
    };
    const write = jest.fn(async () => undefined);
    const own = ownPaperStoreFrom({ readSync, write, keepAside: noLog }, noLog);
    const chosen = chosenPaperFrom({ readSync: () => null, write: async () => undefined }, noLog, own);
    expect(chosen.current()).toBeNull();
    await open({ own, chosen });
    isReadable = true;
    await print();
    await waitFor(() => expect(chosen.current()?.id).toBe("yours"));
    expect(own.current()?.paper.sections.map((section) => section.id)).toEqual(["history"]);
    expect(write).not.toHaveBeenCalled();
  });

  it("says that the reader is offline", async () => {
    await open(phoneWith(), false);
    expect(await screen.findByText(/^You’re offline\./)).toBeOnTheScreen();
  });

  it("leads to the finished papers and to About Slowpaper", async () => {
    await open(phoneWith());
    await fireEvent.press(screen.getByRole("link", { name: "Or read a finished paper" }));
    expect(router.push).toHaveBeenLastCalledWith("/shelf");
    await fireEvent.press(screen.getByRole("link", { name: "About Slowpaper" }));
    expect(router.push).toHaveBeenLastCalledWith("/about");
  });

  it("says that the reader's paper was put aside, when it couldn't be read", async () => {
    await open(phoneWith("{"));
    expect(screen.getByText(/^Your own paper couldn’t be read/)).toBeOnTheScreen();
  });
});
