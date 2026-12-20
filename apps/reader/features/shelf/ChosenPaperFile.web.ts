import type { ChosenPaperFile } from "./ChosenPaperFile";

export type { ChosenPaperFile } from "./ChosenPaperFile";

const key = "slowpaper.paper";

/** The web reader keeps the choice in the browser's local storage. */
export const chosenPaperFile: ChosenPaperFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
};
