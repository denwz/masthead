import type { DocumentFile } from "./DocumentFile";

export type { DocumentFile } from "./DocumentFile";

/** The web reader keeps the reader's own things in the browser's local storage. */
export function documentFile(name: string): DocumentFile {
  const key = `slowpaper.${name}`;
  /** What this tab last read or wrote; undefined before it did either. */
  let known: string | null | undefined;
  const stored = (): string | null => globalThis.localStorage.getItem(key);
  const haveWritten = (): boolean => known !== undefined && stored() !== known;
  return {
    readSync: () => (known = stored()),
    write: async (text) => {
      globalThis.localStorage.setItem(key, text);
      known = text;
    },
    keepAside: () => {
      const text = stored();
      if (text !== null) {
        globalThis.localStorage.setItem(`${key}.unreadable-${Date.now()}`, text);
        globalThis.localStorage.removeItem(key);
      }
      known = null;
    },
    otherTabs: {
      haveWritten,
      onWrite: (listener) => globalThis.addEventListener("storage", listener),
    },
  };
}
