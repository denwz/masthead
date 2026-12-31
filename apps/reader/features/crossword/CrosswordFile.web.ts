import type { CrosswordFile } from "./CrosswordFile";

export type { CrosswordFile } from "./CrosswordFile";

const key = "slowpaper.crossword";

/** The web reader keeps the crossword in the browser's local storage. */
export const crosswordFile: CrosswordFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
};
