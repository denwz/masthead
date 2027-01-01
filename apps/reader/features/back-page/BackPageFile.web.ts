import type { BackPageFile } from "./BackPageFile";

export type { BackPageFile } from "./BackPageFile";

const key = "slowpaper.back-page";

/** The web reader keeps the back page in the browser's local storage. */
export const backPageFile: BackPageFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
};
