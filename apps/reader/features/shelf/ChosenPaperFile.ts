import { File, Paths } from "expo-file-system";

/** The file that holds the reader's choice of Paper, so a test can stand in for it. */
export type ChosenPaperFile = {
  /** Read at once, so the first frame already knows whether to open the shelf or the Edition. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function paperFile(): File {
  return new File(Paths.document, "paper.json");
}

/** In Documents, like the saved Editions: kept on the phone and in its own backups, never sent anywhere. */
export const chosenPaperFile: ChosenPaperFile = {
  readSync: () => {
    const file = paperFile();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => paperFile().write(text),
};
