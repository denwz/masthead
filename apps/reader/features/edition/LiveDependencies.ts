import { ownPaperId } from "@slowpaper/core";
import { Image } from "expo-image";

import { askSite } from "../feeds/AskSite";
import { type FeedPatience, openingPatience } from "../feeds/AskFeeds";
import { ownEditionSource, poolSource } from "../own/OwnEdition";
import { readerClock } from "../delivery/DeliveryTime";
import { ownPaperStore } from "../own/OwnPaperStore";
import { editionSource, textsSource } from "./EditionSource";
import type { EditionDependencies } from "./OpenEdition";
import { earlierEditionsStore, feedMemoryStore, savedEditionStore, savedTextsStore } from "./SavedEdition";

function log(message: string, cause?: unknown): void {
  console.error(message, ...(cause === undefined ? [] : [cause]));
}

function note(message: string, cause?: unknown): void {
  console.info(message, ...(cause === undefined ? [] : [cause]));
}

function storesOf(paperId: string): Pick<EditionDependencies, "store" | "earlierStore"> {
  return { store: savedEditionStore(paperId), earlierStore: earlierEditionsStore(paperId) };
}

/**
 * The device's own store, network, clock and image cache, for one Paper's Edition. `patience` is how long the
 * reader's own Paper waits for the feeds they added.
 */
export function liveDependencies(paperId: string, patience: FeedPatience = openingPatience): EditionDependencies {
  const clock = readerClock();
  return {
    ...storesOf(paperId),
    fetchEdition:
      paperId === ownPaperId
        ? ownEditionSource({
            fetchPool: poolSource(),
            own: ownPaperStore,
            storesOf,
            feeds: {
              ask: askSite,
              patience,
              memory: feedMemoryStore(paperId),
              now: Date.now,
              timezone: clock.timezone,
            },
            clock: () => performance.now(),
            note,
          })
        : editionSource(paperId),
    now: Date.now(),
    clock,
    log,
    note,
    textsStore: savedTextsStore(paperId),
    fetchTexts: textsSource(),
    prefetch: (url) => Image.prefetch(url, "disk"),
  };
}
