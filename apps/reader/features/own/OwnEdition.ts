import fixtureBundle from "@slowpaper/core/fixtures/EditionBundle.json";
import {
  type EditionBundle,
  parseEditionBundle,
  parseStoryPool,
  poolPaperId,
  printOwnEdition,
  type StoryPool,
  storyPoolVersion,
} from "@slowpaper/core";

import { editionsBase, type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import type { SavedEditionStore } from "../edition/SavedEdition";
import type { OwnPaperStore } from "./OwnPaperStore";

/**
 * A pool made from the made-up fixture Edition, so a development build without a server prints the reader's
 * own Paper from the same stories the fixture Edition shows.
 */
export function fixturePool(): StoryPool {
  const items = [
    ...fixtureBundle.edition.frontPage,
    ...fixtureBundle.edition.sections.flatMap((section) => section.items),
  ];
  return {
    version: storyPoolVersion,
    date: fixtureBundle.date,
    cutoff: fixtureBundle.edition.cutoff,
    sources: Object.fromEntries(fixtureBundle.paper.rules.sources.map((source) => [source.sourceId, source.name])),
    stories: items.map((item) => ({ key: item.storyKey, articles: [item.article] })),
    textsPath: null,
  };
}

/** A story pool's cutoff, or null when it is not a pool the app can read. */
export function poolCutoff(json: unknown): number | null {
  const parsed = parseStoryPool(json);
  return parsed.ok ? parsed.pool.cutoff : null;
}

/**
 * Where the reader's story pool comes from: the hourly pool for their delivery, beside the Editions, as for
 * a Starter Paper's Edition (spec 009, item 4; spec 010, item 2).
 */
export function poolSource(
  base: string | null = editionsBase(),
  isDevelopment: boolean = __DEV__,
): (delivery: number) => Promise<FetchedJson> {
  if (base !== null) {
    return (delivery) => fetchForDelivery(base, poolPaperId, delivery, poolCutoff);
  }
  if (isDevelopment) {
    return async () => ({ kind: "fetched", json: fixturePool() });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}

export type OwnEditionDependencies = {
  fetchPool: (delivery: number) => Promise<FetchedJson>;
  own: OwnPaperStore;
  /** The reader's last printed Edition, where today's window starts. */
  store: SavedEditionStore;
  clock: () => number;
  note: (message: string) => void;
};

/**
 * The reader's last printed Edition, saved on the phone. One that cannot be read counts as none: the Edition
 * screen reads the same file and logs why.
 */
async function lastPrinted(store: SavedEditionStore): Promise<EditionBundle | null> {
  const text = await store.read();
  if (text === null) {
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = parseEditionBundle(json);
  return parsed.ok ? parsed.bundle : null;
}

/**
 * Today's Edition of the reader's own Paper, printed on the phone from the day's story pool (item 4), in the
 * shape of a fetched Edition, so saving, offline reading and the notices work as for a Starter Paper. Only
 * the pool is fetched: the reader's rules never leave the phone.
 */
export function ownEditionSource(dependencies: OwnEditionDependencies): (delivery: number) => Promise<FetchedJson> {
  return async (delivery) => {
    const fetched = await dependencies.fetchPool(delivery);
    if (fetched.kind !== "fetched") {
      return fetched;
    }
    const parsed = parseStoryPool(fetched.json);
    if (!parsed.ok) {
      return { kind: "failed", reason: `The story pool is unusable: ${parsed.reason}` };
    }
    const own = dependencies.own.current();
    if (own === null) {
      return { kind: "failed", reason: "There is no paper of your own to print" };
    }
    const previous = await lastPrinted(dependencies.store);
    // A pool already printed gives the same Edition again: printed afresh, its window would be empty.
    if (previous !== null && previous.paper.id === own.paper.id && previous.edition.cutoff >= parsed.pool.cutoff) {
      return { kind: "fetched", json: previous };
    }
    const started = dependencies.clock();
    const bundle = printOwnEdition(own.paper, parsed.pool, previous?.edition ?? null);
    dependencies.note(
      `Printed your paper for ${parsed.pool.date} in ${Math.round(dependencies.clock() - started)} ms: ${bundle.edition.storyCount} stories from ${parsed.pool.stories.length}.`,
    );
    return { kind: "fetched", json: bundle };
  };
}
