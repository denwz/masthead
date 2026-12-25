import {
  constants,
  type EditionBundle,
  parseEditionBundle,
  parseStoryPool,
  poolPaperId,
  printOwnEdition,
} from "@slowpaper/core";

import { editionsBase, type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import type { SavedEditionStore } from "../edition/SavedEdition";
import type { OwnPaperStore } from "./OwnPaperStore";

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
  // __DEV__ is written out so that a release build leaves the fixture out of its bundle.
  if (__DEV__ && isDevelopment) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
    const { fixturePool } = require("../edition/EditionFixture") as typeof import("../edition/EditionFixture");
    return async () => ({ kind: "fetched", json: fixturePool() });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}

export type OwnEditionDependencies = {
  fetchPool: (delivery: number) => Promise<FetchedJson>;
  own: OwnPaperStore;
  /** The reader's last printed Edition, where today's window starts. */
  store: SavedEditionStore;
  /** The reader's printed Editions before that one, whose stories don't fill a place (spec 015). */
  earlierStore: SavedEditionStore;
  clock: () => number;
  note: (message: string, cause?: unknown) => void;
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
 * The reader's printed Editions as kept for printing the next ones, newest first. A list that cannot be read counts
 * as empty: at worst a story fills a place again.
 */
async function keptEditions({ earlierStore, note }: OwnEditionDependencies): Promise<EditionBundle[]> {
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
    note("Your earlier papers could not be read, and don't count today", cause);
    return [];
  }
}

/** Keeps the last printed Edition with those before it, so later ones don't repeat them once a new one replaces it. */
async function keepEarlier({ earlierStore, note }: OwnEditionDependencies, editions: EditionBundle[]): Promise<void> {
  try {
    await earlierStore.write(JSON.stringify(editions.slice(0, constants.editionsNotRepeated)));
  } catch (cause) {
    note("Your last paper could not be kept for later ones", cause);
  }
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
    const earlier = (await keptEditions(dependencies)).filter(
      (kept) => previous === null || kept.edition.cutoff < previous.edition.cutoff,
    );
    const started = dependencies.clock();
    const bundle = printOwnEdition(
      own.paper,
      parsed.pool,
      previous?.edition ?? null,
      earlier.slice(0, constants.editionsNotRepeated - 1).map((kept) => kept.edition),
    );
    dependencies.note(
      `Printed your paper for ${parsed.pool.date} in ${Math.round(dependencies.clock() - started)} ms: ${bundle.edition.storyCount} stories from ${parsed.pool.stories.length}.`,
    );
    if (previous !== null) {
      await keepEarlier(dependencies, [previous, ...earlier]);
    }
    return { kind: "fetched", json: bundle };
  };
}
