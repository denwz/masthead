import {
  constants,
  type DeliveryClock,
  type EditionBundle,
  type OwnPaper,
  parseEditionBundle,
  parseStoryPool,
  poolPaperId,
  printOwnEdition,
  readerDate,
} from "@slowpaper/core";

import { earlierEditions } from "../edition/EarlierEditions";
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

type PaperStores = { store: SavedEditionStore; earlierStore: SavedEditionStore };

export type OwnEditionDependencies = {
  fetchPool: (delivery: number) => Promise<FetchedJson>;
  own: OwnPaperStore;
  /** Where a Paper's last Edition is saved, and the ones it replaced. */
  storesOf: (paperId: string) => PaperStores;
  /** The reader's delivery time and the phone's timezone now, which date the paper being printed. */
  readerClock: () => DeliveryClock;
  clock: () => number;
  note: (message: string, cause?: unknown) => void;
};

/**
 * A Paper's last Edition, saved on the phone; for the reader's own, today's window starts there. One that cannot be read counts as none: the Edition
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
 * The Editions before the last printed one whose stories don't fill a place (spec 015, item 1). Until the reader's own
 * Paper has printed three, those of the Starter Paper it was copied from count too: the reader read them. The one on
 * screen doesn't count when the first own Edition is of the same morning and so replaces it.
 */
async function editionsBefore(
  previous: EditionBundle | null,
  { paper, from }: OwnPaper,
  poolCutoff: number,
  { storesOf, readerClock, note }: OwnEditionDependencies,
): Promise<EditionBundle[]> {
  const wanted = constants.editionsNotRepeated - 1;
  const own = (await earlierEditions(storesOf(paper.id).earlierStore, note)).filter(
    (kept) => previous === null || kept.edition.cutoff < previous.edition.cutoff,
  );
  if (own.length >= wanted) {
    return own.slice(0, wanted);
  }
  const starter = storesOf(from);
  const replaced = await earlierEditions(starter.earlierStore, note);
  const last = await lastPrinted(starter.store);
  if (previous === null) {
    const isOfAnEarlierMorning = last !== null && last.date < readerDate(readerClock(), poolCutoff);
    return [...own, ...(isOfAnEarlierMorning ? [last] : []), ...replaced];
  }
  const read = [...(last === null ? [] : [last]), ...replaced];
  return [...own, ...read.filter((edition) => edition.edition.cutoff <= previous.edition.cutoff)];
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
    const previous = await lastPrinted(dependencies.storesOf(own.paper.id).store);
    // A pool already printed gives the same Edition again: printed afresh, its window would be empty.
    if (previous !== null && previous.paper.id === own.paper.id && previous.edition.cutoff >= parsed.pool.cutoff) {
      return { kind: "fetched", json: previous };
    }
    const earlier = await editionsBefore(previous, own, parsed.pool.cutoff, dependencies);
    const started = dependencies.clock();
    const bundle = printOwnEdition(
      own.paper,
      parsed.pool,
      previous?.edition ?? null,
      earlier.map((bundle) => bundle.edition),
    );
    dependencies.note(
      `Printed your paper for ${parsed.pool.date} in ${Math.round(dependencies.clock() - started)} ms: ${bundle.edition.storyCount} stories from ${parsed.pool.stories.length}.`,
    );
    return { kind: "fetched", json: bundle };
  };
}
