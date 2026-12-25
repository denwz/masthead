import { ownPaperId } from "@slowpaper/core";
import { Image } from "expo-image";

import { ownEditionSource, poolSource } from "../own/OwnEdition";
import { readerClock } from "../delivery/DeliveryTime";
import { ownPaperStore } from "../own/OwnPaperStore";
import { editionSource, textsSource } from "./EditionSource";
import type { EditionDependencies } from "./OpenEdition";
import { earlierEditionsStore, savedEditionStore, savedTextsStore } from "./SavedEdition";

function log(message: string, cause?: unknown): void {
  console.error(message, ...(cause === undefined ? [] : [cause]));
}

function note(message: string, cause?: unknown): void {
  console.info(message, ...(cause === undefined ? [] : [cause]));
}

/** The device's own store, network, clock and image cache, for one Paper's Edition. */
export function liveDependencies(paperId: string): EditionDependencies {
  const store = savedEditionStore(paperId);
  return {
    store,
    fetchEdition:
      paperId === ownPaperId
        ? ownEditionSource({
            fetchPool: poolSource(),
            own: ownPaperStore,
            store,
            earlierStore: earlierEditionsStore(paperId),
            clock: () => performance.now(),
            note,
          })
        : editionSource(paperId),
    now: Date.now(),
    clock: readerClock(),
    log,
    note,
    textsStore: savedTextsStore(paperId),
    fetchTexts: textsSource(),
    prefetch: (url) => Image.prefetch(url, "disk"),
  };
}
