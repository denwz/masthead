import { File, Paths } from "expo-file-system";

/** The file that holds the reader's crossword, so a test can stand in for it. */
export type CrosswordFile = {
  /** Read at once, so the page prints with the letters in it. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function current(): File {
  return new File(Paths.document, "crossword.json");
}

/** In Documents: kept on the phone and in its own backups, never sent anywhere. */
export const crosswordFile: CrosswordFile = {
  readSync: () => {
    const file = current();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => current().write(text),
};
