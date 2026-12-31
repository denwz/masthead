import type { DocumentFile } from "./DocumentFile";

export type { DocumentFile } from "./DocumentFile";

/** The web reader keeps the reader's own things in the browser's local storage. */
export function documentFile(name: string): DocumentFile {
  const key = `slowpaper.${name}`;
  return {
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
}
