import type { FirstEditionFile } from "./FirstEditionFile";

export type { FirstEditionFile } from "./FirstEditionFile";

const key = "slowpaper.first-edition";

/** The web reader keeps the date in the browser's local storage. */
export const firstEditionFile: FirstEditionFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
};
