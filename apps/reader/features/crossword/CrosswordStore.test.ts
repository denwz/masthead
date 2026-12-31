import { describe, expect, it, jest } from "@jest/globals";

import type { CrosswordFile } from "./CrosswordFile";
import { crosswordStoreFrom, type FilledCrossword } from "./CrosswordStore";

const filled: FilledCrossword = { date: "2027-01-02", letters: " PA  ", showsAnswers: false };

/** Lets the writes that wait for each other finish. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function file(text: string | null, write: CrosswordFile["write"] = async () => undefined) {
  const written: string[] = [];
  const stored: CrosswordFile = {
    readSync: () => text,
    write: async (next) => {
      await write(next);
      written.push(next);
    },
  };
  return { stored, written };
}

describe("the crossword on the phone", () => {
  it("is printed until the reader turns it off, and holds no letters at first", () => {
    expect(crosswordStoreFrom(file(null).stored, jest.fn()).current()).toEqual({ isOn: true, filled: null });
  });

  it("keeps the switch and the letters at once and on the phone, so they survive a restart", async () => {
    const { stored, written } = file(null);
    const store = crosswordStoreFrom(stored, jest.fn());
    const listener = jest.fn();
    store.subscribe(listener);
    store.fill(filled);
    store.turn(false);
    expect(store.current()).toEqual({ isOn: false, filled });
    expect(listener).toHaveBeenCalledTimes(2);
    await settled();
    expect(crosswordStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current()).toEqual({
      isOn: false,
      filled,
    });
  });

  it("writes letters in the order they were typed, also when an earlier write is slow or fails", async () => {
    const log = jest.fn();
    const slow = [30, 1, 1];
    const { stored, written } = file(null, async (text) => {
      await new Promise((resolve) => setTimeout(resolve, slow.shift()));
      if (text.includes("SECOND")) {
        throw new Error("disk full");
      }
    });
    const store = crosswordStoreFrom(stored, log);
    for (const letters of ["FIRST", "SECOND", "THIRD"]) {
      store.fill({ ...filled, letters });
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(written.map((text) => (JSON.parse(text) as { filled: FilledCrossword }).filled.letters)).toEqual([
      "FIRST",
      "THIRD",
    ]);
    expect(log).toHaveBeenCalledWith("The crossword could not be kept on the phone", expect.any(Error));
  });

  it("starts afresh when the file can't be read or used, and says why", () => {
    const log = jest.fn();
    const unreadable: CrosswordFile = {
      readSync: () => {
        throw new Error("disk error");
      },
      write: async () => undefined,
    };
    for (const stored of [unreadable, file("{").stored, file("[]").stored, file('{"isOn":"no"}').stored]) {
      expect(crosswordStoreFrom(stored, log).current()).toEqual({ isOn: true, filled: null });
    }
    expect(log.mock.calls.map((call) => call[0])).toEqual([
      "The crossword could not be read",
      "The crossword could not be read",
      "The crossword on the phone is unusable",
      "The crossword on the phone is unusable",
    ]);
  });

  it("keeps the switch when only the letters are unusable", () => {
    const text = JSON.stringify({ isOn: false, filled: { ...filled, letters: "pa?" } });
    expect(crosswordStoreFrom(file(text).stored, jest.fn()).current()).toEqual({ isOn: false, filled: null });
  });
});
