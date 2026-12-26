import type { SavedEditionStore } from "./SavedEdition";

export type { SavedEditionStore } from "./SavedEdition";

const nothingSaved: SavedEditionStore = {
  read: async () => null,
  write: async () => undefined,
};

/** The web reader keeps nothing on the device yet: every visit fetches today's Edition. */
export function savedEditionStore(): SavedEditionStore {
  return nothingSaved;
}

export function savedTextsStore(): SavedEditionStore {
  return nothingSaved;
}

export function earlierEditionsStore(): SavedEditionStore {
  return nothingSaved;
}

export function feedMemoryStore(): SavedEditionStore {
  return nothingSaved;
}

/** The web reader never saved an Edition. */
export function removeRetiredSavedEdition(): void {
  return undefined;
}
