import { describe, expect, it, jest } from "@jest/globals";

import type { BackPageFile } from "./BackPageFile";
import { backPageStoreFrom, type FilledGame } from "./BackPageStore";

const filled: FilledGame = { date: "2027-01-02", letters: " PA  ", showsAnswers: false };

/** Lets the writes that wait for each other finish. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function file(text: string | null, write: BackPageFile["write"] = async () => undefined) {
  const written: string[] = [];
  const stored: BackPageFile = {
    readSync: () => text,
    write: async (next) => {
      await write(next);
      written.push(next);
    },
  };
  return { stored, written };
}

const untouched = {
  prints: { crossword: true, sudoku: true, didYouKnow: true },
  filled: { crossword: null, sudoku: null },
  facts: {},
};

describe("the back page on the phone", () => {
  it("is printed whole until the reader takes a piece out, and holds no letters at first", () => {
    expect(backPageStoreFrom(file(null).stored, jest.fn()).current()).toEqual(untouched);
  });

  it("keeps the switch and the letters at once and on the phone, so they survive a restart", async () => {
    const { stored, written } = file(null);
    const store = backPageStoreFrom(stored, jest.fn());
    const listener = jest.fn();
    store.subscribe(listener);
    store.fill("crossword", filled);
    store.turn("crossword", false);
    expect(store.current()).toEqual({
      prints: { crossword: false, sudoku: true, didYouKnow: true },
      filled: { crossword: filled, sudoku: null },
      facts: {},
    });
    expect(listener).toHaveBeenCalledTimes(2);
    await settled();
    expect(backPageStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current()).toEqual({
      prints: { crossword: false, sudoku: true, didYouKnow: true },
      filled: { crossword: filled, sudoku: null },
      facts: {},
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
    const store = backPageStoreFrom(stored, log);
    for (const letters of ["FIRST", "SECOND", "THIRD"]) {
      store.fill("crossword", { ...filled, letters });
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(
      written.map((text) => (JSON.parse(text) as { filled: { crossword: FilledGame } }).filled.crossword.letters),
    ).toEqual(["FIRST", "THIRD"]);
    expect(log).toHaveBeenCalledWith("The back page could not be kept on the phone", expect.any(Error));
  });

  it("starts afresh when the file can't be read or used, and says why", () => {
    const log = jest.fn();
    const unreadable: BackPageFile = {
      readSync: () => {
        throw new Error("disk error");
      },
      write: async () => undefined,
    };
    for (const stored of [unreadable, file("{").stored, file("[]").stored, file('{"prints":"no"}').stored]) {
      expect(backPageStoreFrom(stored, log).current()).toEqual(untouched);
    }
    expect(log.mock.calls.map((call) => call[0])).toEqual([
      "The back page could not be read",
      "The back page could not be read",
      "The back page on the phone is unusable",
      "The back page on the phone is unusable",
    ]);
  });

  it("keeps each game's squares apart", () => {
    const store = backPageStoreFrom(file(null).stored, jest.fn());
    const digits = { date: "2027-01-03", letters: "7 ", showsAnswers: false };
    store.fill("crossword", filled);
    store.fill("sudoku", digits);
    expect(store.current().filled).toEqual({ crossword: filled, sudoku: digits });
  });

  it("keeps the switch and the other game when one game's squares are unusable, and prints a piece it doesn't know of yet", () => {
    const digits = { ...filled, letters: "7 " };
    const text = JSON.stringify({
      prints: { crossword: false },
      filled: { crossword: { ...filled, letters: "pa?" }, sudoku: digits },
    });
    expect(backPageStoreFrom(file(text).stored, jest.fn()).current()).toEqual({
      prints: { crossword: false, sudoku: true, didYouKnow: true },
      filled: { crossword: null, sudoku: digits },
      facts: {},
    });
  });

  it("keeps the date of each fact that was printed, and leaves out what isn't a date", async () => {
    const { stored, written } = file('{"prints":{},"facts":{"three-hearts":"2027-01-02","ceres":"today","swift":3}}');
    const store = backPageStoreFrom(stored, jest.fn());
    store.keepFact("snow", "2027-01-03");
    const facts = { "three-hearts": "2027-01-02", snow: "2027-01-03" };
    expect(store.current()).toEqual({ ...untouched, facts });
    await settled();
    expect(backPageStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current().facts).toEqual(facts);
  });
});
