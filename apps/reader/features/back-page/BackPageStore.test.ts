import { describe, expect, it, jest } from "@jest/globals";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { backPageStoreFrom, type FilledGame } from "./BackPageStore";

const filled: FilledGame = { date: "2027-01-02", letters: " PA  ", showsAnswers: false };

/** Lets the writes that wait for each other finish. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function file(text: string | null, write: DocumentFile["write"] = async () => undefined) {
  const written: string[] = [];
  const stored: DocumentFile = {
    readSync: () => text,
    write: async (next) => {
      await write(next);
      written.push(next);
    },
    keepAside: jest.fn(),
  };
  return { stored, written };
}

const untouched = {
  prints: { crossword: true, sudoku: true, codeword: false, wordSearch: false, didYouKnow: true },
  filled: { crossword: null, sudoku: null, codeword: null },
  facts: {},
  factOfPaper: {},
  foundInPaper: {},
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
      prints: { crossword: false, sudoku: true, codeword: false, wordSearch: false, didYouKnow: true },
      filled: { crossword: filled, sudoku: null, codeword: null },
      facts: {},
      factOfPaper: {},
      foundInPaper: {},
    });
    expect(listener).toHaveBeenCalledTimes(2);
    await settled();
    expect(backPageStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current()).toEqual({
      prints: { crossword: false, sudoku: true, codeword: false, wordSearch: false, didYouKnow: true },
      filled: { crossword: filled, sudoku: null, codeword: null },
      facts: {},
      factOfPaper: {},
      foundInPaper: {},
    });
  });

  it("keeps the letters for this run when the phone can't save them, and saves them with the next", async () => {
    const log = jest.fn();
    const { stored, written } = file(null, async (text) => {
      if (text.includes("SECOND")) {
        throw new Error("disk full");
      }
    });
    const store = backPageStoreFrom(stored, log);
    store.fill("crossword", { ...filled, letters: "SECOND" });
    await settled();
    expect(log).toHaveBeenCalledWith("The back page could not be kept on the phone", expect.any(Error));
    expect(store.current().filled.crossword?.letters).toBe("SECOND");
    store.fill("crossword", { ...filled, letters: "THIRD" });
    await settled();
    expect(written).toHaveLength(1);
  });

  it("never writes over a file it can't read, and lets the reader play on until it can", async () => {
    const { stored, written } = file('{"prints":{"crossword":false}}');
    const readSync = jest.fn(stored.readSync).mockImplementation(() => {
      throw new Error("disk error");
    });
    const store = backPageStoreFrom({ ...stored, readSync }, jest.fn());
    store.fill("crossword", filled);
    store.keepFact("morning-brief", { date: "2027-01-02", factId: "snow" });
    expect(store.current()).toMatchObject({ filled: { crossword: filled }, facts: { snow: "2027-01-02" } });
    await settled();
    expect(written).toEqual([]);
    readSync.mockImplementation(stored.readSync);
    expect(store.current().prints.crossword).toBe(false);
  });

  it("starts afresh when what the file holds is no back page, and puts it aside", () => {
    for (const text of ["{", "[]", '{"prints":"no"}']) {
      const log = jest.fn();
      const { stored } = file(text);
      expect(backPageStoreFrom(stored, log).current()).toEqual(untouched);
      expect(stored.keepAside).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith("The back page on the phone is unusable and was put aside");
    }
  });

  it("keeps each game's squares apart", () => {
    const store = backPageStoreFrom(file(null).stored, jest.fn());
    const digits = { date: "2027-01-03", letters: "7 ", showsAnswers: false };
    store.fill("crossword", filled);
    store.fill("sudoku", digits);
    expect(store.current().filled).toEqual({ crossword: filled, sudoku: digits, codeword: null });
  });

  it("keeps the switch and the other game when one game's squares are unusable, and has a piece it doesn't know of yet as it is at first", () => {
    const digits = { ...filled, letters: "7 " };
    const text = JSON.stringify({
      prints: { crossword: false },
      filled: { crossword: { ...filled, letters: "pa?" }, sudoku: digits },
    });
    expect(backPageStoreFrom(file(text).stored, jest.fn()).current()).toEqual({
      prints: { crossword: false, sudoku: true, codeword: false, wordSearch: false, didYouKnow: true },
      filled: { crossword: null, sudoku: digits, codeword: null },
      facts: {},
      factOfPaper: {},
      foundInPaper: {},
    });
  });

  it("keeps the last date of each fact and the fact of each paper, and leaves out what it can't use", async () => {
    const { stored, written } = file(
      JSON.stringify({
        prints: {},
        facts: { "three-hearts": "2027-01-02", ceres: "today", swift: 3 },
        factOfPaper: { "world-desk": { date: "2027-01-02", factId: "three-hearts" }, own: { date: 3 } },
      }),
    );
    const store = backPageStoreFrom(stored, jest.fn());
    store.keepFact("morning-brief", { date: "2027-01-03", factId: "snow" });
    const expected = {
      ...untouched,
      facts: { "three-hearts": "2027-01-02", snow: "2027-01-03" },
      factOfPaper: {
        "world-desk": { date: "2027-01-02", factId: "three-hearts" },
        "morning-brief": { date: "2027-01-03", factId: "snow" },
      },
    };
    expect(store.current()).toEqual(expected);
    await settled();
    expect(backPageStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current()).toEqual(expected);
  });

  it("keeps the words found in each paper, and leaves out what it can't use", async () => {
    const morning = { letters: "OCEANROBOT", words: ["OCEAN"], showsAnswers: false };
    const { stored, written } = file(
      JSON.stringify({
        prints: {},
        foundInPaper: { "morning-brief": { ...morning, words: ["OCEAN", 3] }, own: { letters: "OCEANROBOT" } },
      }),
    );
    const store = backPageStoreFrom(stored, jest.fn());
    expect(store.current().foundInPaper).toEqual({ "morning-brief": morning });
    const world = { letters: "OCEANROBOT", words: ["ROBOT"], showsAnswers: true };
    store.keepFound("world-desk", world);
    await settled();
    expect(backPageStoreFrom(file(written.at(-1) as string).stored, jest.fn()).current().foundInPaper).toEqual({
      "morning-brief": morning,
      "world-desk": world,
    });
  });
});
