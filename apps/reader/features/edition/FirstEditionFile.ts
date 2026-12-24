import { File, Paths } from "expo-file-system";

/** The file that holds the date of the reader's first Edition, so a test can stand in for it. */
export type FirstEditionFile = {
  /** Read at once, so the end of the Edition is right the first time it is drawn. */
  readSync: () => string | null;
  write: (text: string) => Promise<void>;
};

function firstEdition(): File {
  return new File(Paths.document, "first-edition.json");
}

/** In Documents, beside the chosen Paper: kept on the phone and never sent anywhere. */
export const firstEditionFile: FirstEditionFile = {
  readSync: () => {
    const file = firstEdition();
    return file.exists ? file.textSync() : null;
  },
  write: (text) => firstEdition().write(text),
};
