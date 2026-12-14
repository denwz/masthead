import type { SavedEditionStore } from "./SavedEdition";

export type { SavedEditionStore } from "./SavedEdition";

/** The web reader keeps nothing on the device yet: every visit fetches today's Edition. */
export const savedEditionStore: SavedEditionStore = {
  read: async () => null,
  write: async () => undefined,
};
