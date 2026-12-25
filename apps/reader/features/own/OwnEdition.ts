import {
  type Article,
  constants,
  type EditionBundle,
  editionDate,
  feedArticles,
  itemsOf,
  type OwnPaper,
  parseEditionBundle,
  parseStoryPool,
  poolPaperId,
  type PrintedFeeds,
  printOwnEdition,
  readAhead,
  seenByReader,
  type StoryPool,
} from "@slowpaper/core";

import { earlierEditions } from "../edition/EarlierEditions";
import { editionsBase, type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import { type AskedFeeds, askFeeds, type AskSiteForPaper, type FeedPatience } from "../feeds/AskFeeds";
import { pauses } from "../feeds/Pauses";
import type { SavedEditionStore } from "../edition/SavedEdition";
import { type FeedMemory, keepFeedMemory, readFeedMemory } from "./FeedMemory";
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
  /** The feeds the reader added (spec 017). */
  feeds: {
    ask: AskSiteForPaper;
    patience: FeedPatience;
    memory: SavedEditionStore;
    now: () => number;
    /** Where the reader is, for the date of the paper that a delivery brings. */
    timezone: string;
  };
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
 * Paper has printed three, those of the Starter Paper it was copied from count too: the reader read them. Today's
 * doesn't count for the first own Edition, which replaces it.
 */
async function editionsBefore(
  previous: EditionBundle | null,
  { paper, from }: OwnPaper,
  { storesOf, note }: OwnEditionDependencies,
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
  if (previous === null) {
    return [...own, ...replaced];
  }
  const last = await lastPrinted(starter.store);
  const read = [...(last === null ? [] : [last]), ...replaced];
  return [...own, ...read.filter((edition) => edition.edition.cutoff <= previous.edition.cutoff)];
}

type ReaderFeeds = { memory: FeedMemory; asked: AskedFeeds | null; ask: () => AskedFeeds };

/**
 * Asks the feeds the reader added for the paper of this delivery, beside the pool. Null when there are none, or when
 * the reader already has that day's paper: opening the app again asks the publishers nothing. When they were asked for
 * this delivery before and no paper came of it, such as while our pool is late, they are asked only once there is one.
 */
async function askReaderFeeds(
  delivery: number,
  { own, storesOf, feeds, clock, note }: OwnEditionDependencies,
): Promise<ReaderFeeds | null> {
  const startedAt = clock();
  const paper = own.current()?.paper;
  if (paper === undefined || paper.sources.every((source) => source.feed === undefined)) {
    return null;
  }
  const previous = await lastPrinted(storesOf(paper.id).store);
  if (previous !== null && previous.date >= editionDate(delivery, feeds.timezone)) {
    return null;
  }
  const memory = await readFeedMemory(feeds.memory, note);
  const muted = new Set(paper.rules.flatMap((rule) => (rule.kind === "mute_source" ? [rule.sourceId] : [])));
  const ask = (): AskedFeeds => {
    const inAllMs = Math.max(0, feeds.patience.inAllMs - (clock() - startedAt));
    return askFeeds(
      paper.sources.filter((source) => !muted.has(source.sourceId)),
      {
        ask: feeds.ask,
        patience: { ...feeds.patience, inAllMs },
        declinedSites: memory.declinedSites,
        now: feeds.now(),
        clock,
        note,
      },
    );
  };
  if (memory.askedFor === delivery) {
    return { memory, asked: null, ask };
  }
  const asked = ask();
  await keepFeedMemory(feeds.memory, { ...memory, askedFor: delivery }, note);
  return { memory, asked, ask };
}

/** What the reader's feeds bring to the Edition printed from this pool; remembered for the next one. */
async function readerFeedsFor(
  readerFeeds: ReaderFeeds | null,
  delivery: number,
  pool: StoryPool,
  { paper }: OwnPaper,
  previous: EditionBundle | null,
  { feeds, note }: OwnEditionDependencies,
): Promise<PrintedFeeds | undefined> {
  if (readerFeeds === null) {
    return undefined;
  }
  const { stories, missing } = await (readerFeeds.asked ?? readerFeeds.ask()).brought(pool.declinedSites);
  const seenBefore = seenByReader(readerFeeds.memory.seen, paper.sources, previous?.edition ?? null);
  const { articles, seen } = feedArticles(stories, seenBefore, pool.cutoff);
  await keepFeedMemory(feeds.memory, { seen, declinedSites: pool.declinedSites, askedFor: delivery }, note);
  return { articles, missing };
}

/** Reads what will be printed or compared, in pieces, so that a tap needn't wait for the whole paper (tenet 5). */
async function readAllAhead(articles: readonly Article[]): Promise<void> {
  const pause = pauses();
  for (const article of articles) {
    if (pause.isDue()) {
      await pause.take();
    }
    readAhead(article);
  }
}

/**
 * Today's Edition of the reader's own Paper, printed on the phone from the day's story pool (item 4), in the
 * shape of a fetched Edition, so saving, offline reading and the notices work as for a Starter Paper. Our server is
 * asked for the pool alone, whatever the Paper holds: the reader's rules and own sources never reach it.
 */
export function ownEditionSource(dependencies: OwnEditionDependencies): (delivery: number) => Promise<FetchedJson> {
  async function print(
    delivery: number,
    fetched: Extract<FetchedJson, { kind: "fetched" }>,
    readerFeeds: ReaderFeeds | null,
  ): Promise<FetchedJson> {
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
    const earlier = await editionsBefore(previous, own, dependencies);
    const feeds = await readerFeedsFor(readerFeeds, delivery, parsed.pool, own, previous, dependencies);
    const started = dependencies.clock();
    const ofThePaper = new Set(own.paper.sources.map((source) => source.sourceId));
    await readAllAhead([
      ...parsed.pool.stories.flatMap((story) => story.articles.filter((article) => ofThePaper.has(article.sourceId))),
      ...(feeds?.articles ?? []),
      ...[...(previous === null ? [] : [previous]), ...earlier].flatMap(({ edition }) =>
        itemsOf(edition).map((item) => item.article),
      ),
    ]);
    const bundle = printOwnEdition(
      own.paper,
      parsed.pool,
      previous?.edition ?? null,
      earlier.map((bundle) => bundle.edition),
      feeds,
    );
    dependencies.note(
      `Printed your paper for ${parsed.pool.date} in ${Math.round(dependencies.clock() - started)} ms: ${bundle.edition.storyCount} stories from ${parsed.pool.stories.length}.`,
    );
    return { kind: "fetched", json: bundle };
  }

  return async (delivery) => {
    const [fetched, readerFeeds] = await Promise.all([
      dependencies.fetchPool(delivery),
      askReaderFeeds(delivery, dependencies),
    ]);
    try {
      return fetched.kind === "fetched" ? await print(delivery, fetched, readerFeeds) : fetched;
    } finally {
      readerFeeds?.asked?.cancel();
    }
  };
}
