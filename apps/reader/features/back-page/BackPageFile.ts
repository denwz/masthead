import { File, Paths } from "expo-file-system";

/** The file that holds what the reader chose and filled in on the back page, so a test can stand in for it. */
export type BackPageFile = {
  /** Read at once, so the page prints with the letters in it. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function current(): File {
  return new File(Paths.document, "back-page.json");
}

/** In Documents: kept on the phone and in its own backups, never sent anywhere. */
export const backPageFile: BackPageFile = {
  readSync: () => {
    const file = current();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => current().write(text),
};
