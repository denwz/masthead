import { constants, type EditionBundle, parseEditionBundle } from "@slowpaper/core";

import type { SavedEditionStore } from "./SavedEdition";

type Note = (message: string, cause?: unknown) => void;

/**
 * The Editions of one Paper that its saved one replaced, newest first (docs/specs/015-a-fuller-paper.md, item 1). A
 * list that cannot be read counts as empty: at worst a story fills a place again.
 */
export async function earlierEditions(earlierStore: SavedEditionStore, note: Note): Promise<EditionBundle[]> {
  try {
    const text = await earlierStore.read();
    const kept: unknown = text === null ? [] : JSON.parse(text);
    if (!Array.isArray(kept)) {
      throw new Error("It is not a list");
    }
    return kept.map((json: unknown) => {
      const parsed = parseEditionBundle(json);
      if (!parsed.ok) {
        throw new Error(parsed.reason);
      }
      return parsed.bundle;
    });
  } catch (cause) {
    note("Earlier papers could not be read, and don't count", cause);
    return [];
  }
}

/** Keeps an Edition a new one is about to replace, so the reader's own Paper doesn't fill a place with its stories. */
export async function keepReplaced(
  earlierStore: SavedEditionStore,
  replaced: EditionBundle,
  note: Note,
): Promise<void> {
  // When saving the new one fails, the same Edition is replaced once more.
  const before = (await earlierEditions(earlierStore, note)).filter(
    (kept) => kept.edition.cutoff < replaced.edition.cutoff,
  );
  try {
    await earlierStore.write(JSON.stringify([replaced, ...before].slice(0, constants.editionsNotRepeated)));
  } catch (cause) {
    note("The last paper could not be kept for later ones", cause);
  }
}
