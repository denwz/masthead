import { Directory, File, Paths } from "expo-file-system";

/** Where a Paper's last Edition that parsed is kept, so it can be read offline (spec 004, decision 3). */
export type SavedEditionStore = {
  /** The saved bundle's text, or null when nothing has been saved. */
  read: () => Promise<string | null>;
  write: (json: string) => Promise<void>;
};

function editionsFolder(): Directory {
  return new Directory(Paths.document, "editions");
}

/** Each Paper's Edition is kept apart, so switching back to one works offline (spec 007, item 6). */
export function savedEditionStore(paperId: string): SavedEditionStore {
  const savedFile = (): File => new File(editionsFolder(), `${paperId}.json`);
  return {
    read: async () => {
      const file = savedFile();
      return file.exists ? file.text() : null;
    },
    write: async (json) => {
      editionsFolder().create({ intermediates: true, idempotent: true });
      await savedFile().write(json);
    },
  };
}

/** The full texts of a Paper's saved Edition, kept beside it (docs/specs/014-full-stories.md). */
export function savedTextsStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-texts`);
}

/** The Editions of a Paper that its saved one replaced (docs/specs/015-a-fuller-paper.md, item 1). */
export function earlierEditionsStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-earlier`);
}

/** What the phone remembers about the reader's own feeds (docs/specs/017-add-your-own-sources.md, item 6). */
export function feedMemoryStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-feeds`);
}

/** The lists of sites we suggest per country, as last fetched (docs/specs/022-news-from-your-country.md, item 8). */
export function siteListsStore(): SavedEditionStore {
  return savedEditionStore("site-lists");
}

/** Removes the one Edition spec 004 kept, of The Masthead Daily, which is no longer printed (spec 007, item 8). */
export function removeRetiredSavedEdition(): void {
  try {
    const retired = new File(Paths.document, "edition.json");
    if (retired.exists) {
      retired.delete();
    }
  } catch (cause) {
    console.error("The retired saved Edition could not be removed", cause);
  }
}
