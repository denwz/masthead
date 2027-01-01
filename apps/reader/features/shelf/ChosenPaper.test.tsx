import { describe, expect, it, jest } from "@jest/globals";
import { ownPaperVersion, paperOfSubjects } from "@slowpaper/core";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { ownPaperStoreFrom } from "../own/OwnPaperStore";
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

  it("is none for a Paper that is no longer printed", () => {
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

describe("the reader's own Paper as the chosen one", () => {
  it("is chosen only once it exists, and follows its name as the reader renames it", async () => {
    const own = ownPaperStoreFrom(
      { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
      noLog,
    );
    const chosen = chosenPaperFrom(fileHolding(null), noLog, own);
    await expect(chosen.choose("yours")).rejects.toThrow(/nor the reader's own/);

    await own.edit({ kind: "renamePaper", name: "My Brief" }, "morning-brief");
    await chosen.choose("yours");
    expect(chosen.current()).toEqual({ id: "yours", name: "My Brief" });
    const listener = jest.fn();
    chosen.subscribe(listener);
    await own.edit({ kind: "renamePaper", name: "The Brief" });
    expect(chosen.current()).toEqual({ id: "yours", name: "The Brief" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("is what opens when the phone doesn't know which Paper was read last", () => {
    const kept = JSON.stringify({ version: ownPaperVersion, ...paperOfSubjects(["world"]) });
    const own = ownPaperStoreFrom(
      { readSync: () => kept, write: async () => undefined, keepAside: () => undefined },
      noLog,
    );
    for (const text of [null, "{", JSON.stringify({ paperId: "masthead-daily" })]) {
      expect(chosenPaperFrom(fileHolding(text), noLog, own).current()).toEqual({ id: "yours", name: "Slowpaper" });
    }
  });

  it("is none when the phone remembers the reader's own Paper but it cannot be read", () => {
    const own = ownPaperStoreFrom(
      { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
      noLog,
    );
    expect(chosenPaperFrom(fileHolding(JSON.stringify({ paperId: "yours" })), noLog, own).current()).toBeNull();
  });

  it("opens, and remembers, the Starter Paper an unusable own Paper came from", async () => {
    const own = ownPaperStoreFrom(
      {
        readSync: () => JSON.stringify({ version: 9, from: "world-desk" }),
        write: async () => undefined,
        keepAside: () => undefined,
      },
      noLog,
    );
    const file = fileHolding(JSON.stringify({ paperId: "yours" }));
    expect(chosenPaperFrom(file, noLog, own).current()).toEqual({ id: "world-desk", name: "The World Desk" });
    await waitFor(() => expect(file.written).toEqual([JSON.stringify({ paperId: "world-desk" })]));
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
