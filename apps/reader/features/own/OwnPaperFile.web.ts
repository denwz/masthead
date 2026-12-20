import type { OwnPaperFile } from "./OwnPaperFile";

export type { OwnPaperFile } from "./OwnPaperFile";

const key = "slowpaper.own-paper";

/** The web reader keeps the reader's own Paper in the browser's local storage. */
export const ownPaperFile: OwnPaperFile = {
  readSync: () => globalThis.localStorage.getItem(key),
  write: async (text) => globalThis.localStorage.setItem(key, text),
  keepAside: () => {
    const text = globalThis.localStorage.getItem(key);
    if (text !== null) {
      globalThis.localStorage.setItem(`${key}.unreadable-${Date.now()}`, text);
      globalThis.localStorage.removeItem(key);
    }
  },
};
