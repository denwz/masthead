import { Image } from "expo-image";

import { editionSource } from "./EditionSource";
import type { EditionDependencies } from "./OpenEdition";
import { savedEditionStore } from "./SavedEdition";

function log(message: string, cause?: unknown): void {
  console.error(message, ...(cause === undefined ? [] : [cause]));
}

function note(message: string, cause?: unknown): void {
  console.info(message, ...(cause === undefined ? [] : [cause]));
}

/** The device's own store, network, clock and image cache. */
export function liveDependencies(): EditionDependencies {
  return {
    store: savedEditionStore,
    fetchEdition: editionSource(),
    now: Date.now(),
    log,
    note,
    prefetch: (url) => Image.prefetch(url, "disk"),
  };
}
