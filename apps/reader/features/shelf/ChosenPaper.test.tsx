import { describe, expect, it, jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { chosenPaperFrom, useChosenPaper } from "./ChosenPaper";
import type { ChosenPaperFile } from "./ChosenPaperFile";

jest.mock("./ChosenPaperFile", () => ({ chosenPaperFile: { readSync: () => null, write: async () => undefined } }));

function fileHolding(text: string | null): ChosenPaperFile & { written: string[] } {
  const written: string[] = [];
  return {
    written,
    readSync: jest.fn(() => text),
    write: async (value) => {
      written.push(value);
    },
  };
}

function noLog(): void {
  return undefined;
}

describe("the chosen Paper", () => {
  it("is none on first launch", () => {
    expect(chosenPaperFrom(fileHolding(null), noLog).current()).toBeNull();
  });

  it("is the Starter Paper the phone remembers, read once", () => {
    const file = fileHolding(JSON.stringify({ paperId: "world-desk" }));
    const chosen = chosenPaperFrom(file, noLog);
    expect(chosen.current()?.name).toBe("The World Desk");
    expect(chosen.current()?.id).toBe("world-desk");
    expect(file.readSync).toHaveBeenCalledTimes(1);
  });

  it("is none for a Paper that is no longer printed, so the shelf opens", () => {
    expect(chosenPaperFrom(fileHolding(JSON.stringify({ paperId: "masthead-daily" })), noLog).current()).toBeNull();
    expect(chosenPaperFrom(fileHolding(JSON.stringify({ paper: 1 })), noLog).current()).toBeNull();
    expect(chosenPaperFrom(fileHolding("null"), noLog).current()).toBeNull();
  });

  it("is none, and logged, when the file is not JSON or cannot be read", () => {
    const log = jest.fn();
    expect(chosenPaperFrom(fileHolding("{"), log).current()).toBeNull();
    const unreadable: ChosenPaperFile = {
      readSync: () => {
        throw new Error("No access");
      },
      write: async () => undefined,
    };
    expect(chosenPaperFrom(unreadable, log).current()).toBeNull();
    expect(log.mock.calls.map(([message]) => message)).toEqual([
      "The chosen Paper is not JSON",
      "The chosen Paper could not be read",
    ]);
  });

  it("remembers a choice at once and on the phone, and tells those who listen", async () => {
    const file = fileHolding(null);
    const chosen = chosenPaperFrom(file, noLog);
    const listener = jest.fn();
    const stop = chosen.subscribe(listener);
    await chosen.choose("culture-review");
    expect(chosen.current()?.id).toBe("culture-review");
    expect(file.written).toEqual([JSON.stringify({ paperId: "culture-review" })]);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    await chosen.choose("world-desk");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps a choice for this run, and logs, when the phone cannot remember it", async () => {
    const log = jest.fn();
    const failing: ChosenPaperFile = {
      readSync: () => null,
      write: async () => {
        throw new Error("Disk full");
      },
    };
    const chosen = chosenPaperFrom(failing, log);
    await chosen.choose("world-desk");
    expect(chosen.current()?.id).toBe("world-desk");
    expect(log).toHaveBeenCalledWith("The chosen Paper could not be remembered on the phone", expect.any(Error));
  });

  it("refuses a Paper that is not a Starter Paper", async () => {
    await expect(chosenPaperFrom(fileHolding(null), noLog).choose("sports-pages")).rejects.toThrow(
      "sports-pages is not a Starter Paper",
    );
  });
});

describe("useChosenPaper", () => {
  function Shown({ store }: { store: ReturnType<typeof chosenPaperFrom> }): React.JSX.Element {
    return <Text>{useChosenPaper(store)?.name ?? "none"}</Text>;
  }

  it("follows the choice as it changes", async () => {
    const store = chosenPaperFrom(fileHolding(null), noLog);
    await render(<Shown store={store} />);
    expect(screen.getByText("none")).toBeOnTheScreen();
    await act(async () => {
      await store.choose("technology-ledger");
    });
    expect(screen.getByText("The Technology Ledger")).toBeOnTheScreen();
  });
});
