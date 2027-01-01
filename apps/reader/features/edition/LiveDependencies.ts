import { ownPaperId } from "@slowpaper/core";
import { Image } from "expo-image";

import { askSite } from "../feeds/AskSite";
import { type FeedPatience, openingPatience } from "../feeds/AskFeeds";
import {
  latestPoolSource,
  ownEditionNow,
  type OwnEditionDependencies,
  ownEditionSource,
  poolSource,
} from "../own/OwnEdition";
import { readerClock } from "../delivery/DeliveryTime";
import { ownPaperStore } from "../own/OwnPaperStore";
import { editionSource, textsSource } from "./EditionSource";
import type { EditionDependencies } from "./OpenEdition";
import { earlierEditionsStore, feedMemoryStore, savedEditionStore, savedTextsStore } from "./SavedEdition";
import { renewSiteLists } from "./SiteListsFile";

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
  const own: OwnEditionDependencies = {
    fetchPool: poolSource(),
    own: ownPaperStore,
    storesOf,
    feeds: { ask: askSite, patience, memory: feedMemoryStore(ownPaperId), now: Date.now },
    renewSiteLists: (published) => {
      renewSiteLists(published, { note }).catch((cause: unknown) => log("The lists of sites were not renewed", cause));
    },
    readerClock,
    clock: () => performance.now(),
    note,
  };
  return {
    ...storesOf(paperId),
    ...(paperId === ownPaperId
      ? { fetchEdition: ownEditionSource(own), fetchNow: ownEditionNow(own, latestPoolSource()) }
      : { fetchEdition: editionSource(paperId) }),
    now: Date.now(),
    clock,
    log,
    note,
    textsStore: savedTextsStore(paperId),
    fetchTexts: textsSource(),
    prefetch: (url) => Image.prefetch(url, "disk"),
  };
}
