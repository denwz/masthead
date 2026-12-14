import { File, Paths } from "expo-file-system";

/** Where the last Edition that parsed is kept, so it can be read offline (spec 004, decision 3). */
export type SavedEditionStore = {
  /** The saved bundle's text, or null when nothing has been saved. */
  read: () => Promise<string | null>;
  write: (json: string) => Promise<void>;
};

function savedFile(): File {
  return new File(Paths.document, "edition.json");
}

export const savedEditionStore: SavedEditionStore = {
  read: async () => {
    const file = savedFile();
    return file.exists ? file.text() : null;
  },
  write: (json) => savedFile().write(json),
};
