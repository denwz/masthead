import { type EditionBundle, parseEditionBundle } from "@masthead/core";

import { savedEditionStore } from "./SavedEdition";

let shown: EditionBundle | null = null;

/** Keeps the Edition on screen in memory, so a story opens from it on its first frame (spec 006, item 5). */
export function rememberEdition(bundle: EditionBundle): void {
  shown = bundle;
}

/** The Edition on screen, if the Edition has been printed in this run of the app. */
export function shownEdition(): EditionBundle | null {
  return shown;
}

/** The saved Edition, for a story opened from a link before the Edition was printed; null when none parses. */
export async function savedEdition(): Promise<EditionBundle | null> {
  const json = await savedEditionStore.read();
  if (json === null) {
    return null;
  }
  const parsed = parseEditionBundle(JSON.parse(json));
  return parsed.ok ? parsed.bundle : null;
}
