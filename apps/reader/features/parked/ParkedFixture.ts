import type { DocumentFile } from "../app-shell/DocumentFile";
import { type ParkedStore, parkedStoreFrom } from "./ParkedStore";

/** A file in memory, for tests, that can be full or unreadable. */
export function fileInMemory(text: string | null = null): DocumentFile & { text: string | null; aside: string[] } {
  const file = {
    text,
    aside: [] as string[],
    readSync: () => file.text,
    write: async (next: string) => {
      file.text = next;
    },
    keepAside: () => {
      file.aside.push(file.text ?? "");
      file.text = null;
    },
  };
  return file;
}

export function storeInMemory(): ParkedStore {
  return parkedStoreFrom(fileInMemory(), () => undefined);
}
