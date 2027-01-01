import {
  type Article,
  type DeliveryClock,
  type Edition,
  type EditionBundle,
  type EditionItem,
  editionDate,
  feedArticles,
  itemsOf,
  type OwnPaper,
  ownPaperId,
  parseEditionBundle,
  parseStoryPool,
  poolPaperId,
  type PrintedFeeds,
  printOwnEdition,
  readAhead,
  readerDate,
  seenByReader,
  type StoryPool,
} from "@slowpaper/core";

import { earlierEditions, notRepeated } from "../edition/EarlierEditions";
import { editionsBase, type FetchedJson, fetchForDelivery, fetchLatest } from "../edition/EditionSource";
import { type AskedFeeds, askFeeds, type AskSiteForPaper, type FeedPatience, sourcesToAsk } from "../feeds/AskFeeds";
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

/** Where the newest story pool comes from, for a paper the reader prints when they want it (spec 021, step 3). */
export function latestPoolSource(base: string | null = editionsBase()): () => Promise<FetchedJson> {
  // Without a base the build has one pool, or none.
  return base === null ? () => poolSource(base)(Date.now()) : () => fetchLatest(base, poolPaperId);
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
  };
  /** Brings the lists of sites we suggest up to date with the pool, beside the printing (spec 022, item 8). */
  renewSiteLists: (published: string | null) => void;
  /** The reader's delivery time and the phone's timezone now, which date the paper being printed. */
  readerClock: () => DeliveryClock;
  clock: () => number;
  note: (message: string, cause?: unknown) => void;
};

type Note = OwnEditionDependencies["note"];

/**
 * A Paper's last Edition, saved on the phone; for the reader's own, today's window starts there. One that cannot be
 * read counts as none: at worst a story is printed again.
 */
async function lastPrinted(store: SavedEditionStore, note: Note): Promise<EditionBundle | null> {
  try {
    const text = await store.read();
    if (text === null) {
      return null;
    }
    const parsed = parseEditionBundle(JSON.parse(text));
    if (!parsed.ok) {
      throw new Error(parsed.reason);
    }
    return parsed.bundle;
  } catch (cause) {
    note("A saved paper could not be read, and doesn't count", cause);
    return null;
  }
}

/** An Edition without the articles first seen after a cutoff. */
function seenBy(cutoff: number, edition: Edition): Edition {
  const wasSeen = ({ article }: EditionItem): boolean => article.firstSeenAt <= cutoff;
  return {
    ...edition,
    frontPage: edition.frontPage.filter(wasSeen),
    sections: edition.sections.map((section) => ({ ...section, items: section.items.filter(wasSeen) })),
  };
}

/**
 * The Editions before the last printed one whose stories don't fill a place (spec 015, item 1). Those
 * the Starter Paper it was copied from brought on earlier mornings count too: the reader read them. What that Paper brought new since the last own Edition is still new in the next one, so it is left out.
 */
async function editionsBefore(
  previous: EditionBundle | null,
  { paper, from }: OwnPaper,
  poolCutoff: number,
  { storesOf, readerClock, note }: OwnEditionDependencies,
): Promise<Edition[]> {
  const before = (await earlierEditions(storesOf(paper.id).earlierStore, note)).filter(
    (kept) => previous === null || kept.edition.cutoff < previous.edition.cutoff,
  );
  const own = notRepeated(previous === null ? before : [previous, ...before], poolCutoff)
    .filter((kept) => kept !== previous)
    .map((kept) => kept.edition);
  const starter = storesOf(from);
  const last = await lastPrinted(starter.store, note);
  const isOfAnEarlierMorning = last !== null && last.date < readerDate(readerClock(), poolCutoff);
  const read = [...(isOfAnEarlierMorning ? [last] : []), ...(await earlierEditions(starter.earlierStore, note))].map(
    (kept) => kept.edition,
  );
  return [...own, ...(previous === null ? read : read.map((edition) => seenBy(previous.edition.cutoff, edition)))];
}

/** Asking the feeds the reader added; `asked` holds them when they were asked beside the pool. */
type ReaderFeeds = { memory: FeedMemory; asked: AskedFeeds | null; ask: () => AskedFeeds };

/** The feeds the reader added, not asked yet. Null when there are none. */
async function readerFeedsOf({ own, feeds, clock, note }: OwnEditionDependencies): Promise<ReaderFeeds | null> {
  const startedAt = clock();
  const paper = own.current()?.paper;
  if (paper === undefined || paper.sources.every((source) => source.feed === undefined)) {
    return null;
  }
  const memory = await readFeedMemory(feeds.memory, note);
  const ask = (): AskedFeeds => {
    const inAllMs = Math.max(0, feeds.patience.inAllMs - (clock() - startedAt));
    return askFeeds(sourcesToAsk(paper), {
      ask: feeds.ask,
      patience: { ...feeds.patience, inAllMs },
      declinedSites: memory.declinedSites,
      now: feeds.now(),
      clock,
      note,
    });
  };
  return { memory, asked: null, ask };
}

/**
 * Asks the feeds the reader added for the paper of this delivery, beside the pool. Null when there are none, or when
 * the reader already has that day's paper: opening the app again asks the publishers nothing. When they were asked for
 * this delivery before and no paper came of it, such as while our pool is late, they are asked only once there is one.
 */
async function askReaderFeeds(delivery: number, dependencies: OwnEditionDependencies): Promise<ReaderFeeds | null> {
  const { storesOf, feeds, readerClock, note } = dependencies;
  const readerFeeds = await readerFeedsOf(dependencies);
  if (readerFeeds === null) {
    return null;
  }
  const previous = await lastPrinted(storesOf(ownPaperId).store, note);
  if (previous !== null && previous.date >= editionDate(delivery, readerClock().timezone)) {
    return null;
  }
  const { memory, ask } = readerFeeds;
  if (memory.askedFor === delivery) {
    return readerFeeds;
  }
  const asked = ask();
  await keepFeedMemory(feeds.memory, { ...memory, askedFor: delivery }, note);
  return { memory, asked, ask };
}

/** What the reader's feeds bring to the Edition printed from this pool; remembered for the next one. */
async function readerFeedsFor(
  readerFeeds: ReaderFeeds | null,
  askedFor: number,
  pool: StoryPool,
  { paper }: OwnPaper,
  previous: EditionBundle | null,
  { feeds, note }: OwnEditionDependencies,
): Promise<PrintedFeeds | undefined> {
  if (readerFeeds === null) {
    return undefined;
  }
  const { stories, missing } = await (readerFeeds.asked ?? readerFeeds.ask()).brought(pool);
  const seenBefore = seenByReader(readerFeeds.memory.seen, paper.sources, previous?.edition ?? null);
  const { articles, seen } = feedArticles(stories, seenBefore, pool.cutoff);
  await keepFeedMemory(feeds.memory, { seen, declinedSites: pool.declinedSites, askedFor }, note);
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

/** The reader's own Paper from a fetched pool: the Edition printed from it before, or a new one. */
async function printFrom(
  askedFor: number,
  fetched: Extract<FetchedJson, { kind: "fetched" }>,
  readerFeeds: ReaderFeeds | null,
  dependencies: OwnEditionDependencies,
): Promise<FetchedJson> {
  const parsed = parseStoryPool(fetched.json);
  if (!parsed.ok) {
    return { kind: "failed", reason: `The story pool is unusable: ${parsed.reason}` };
  }
  dependencies.renewSiteLists(parsed.pool.siteLists);
  const own = dependencies.own.current();
  if (own === null) {
    return { kind: "failed", reason: "There is no paper of your own to print" };
  }
  const previous = await lastPrinted(dependencies.storesOf(own.paper.id).store, dependencies.note);
  // A pool already printed gives the same Edition again: printed afresh, its window would be empty.
  if (previous !== null && previous.paper.id === own.paper.id && previous.edition.cutoff >= parsed.pool.cutoff) {
    return { kind: "fetched", json: previous };
  }
  const earlier = await editionsBefore(previous, own, parsed.pool.cutoff, dependencies);
  const feeds = await readerFeedsFor(readerFeeds, askedFor, parsed.pool, own, previous, dependencies);
  const started = dependencies.clock();
  const ofThePaper = new Set(own.paper.sources.map((source) => source.sourceId));
  await readAllAhead([
    ...parsed.pool.stories.flatMap((story) => story.articles.filter((article) => ofThePaper.has(article.sourceId))),
    ...(feeds?.articles ?? []),
    ...[...(previous === null ? [] : [previous.edition]), ...earlier].flatMap((edition) =>
      itemsOf(edition).map((item) => item.article),
    ),
  ]);
  const bundle = printOwnEdition(own.paper, parsed.pool, previous?.edition ?? null, earlier, feeds);
  dependencies.note(
    `Printed your paper for ${parsed.pool.date} in ${Math.round(dependencies.clock() - started)} ms: ${bundle.edition.storyCount} stories from ${parsed.pool.stories.length}.`,
  );
  return { kind: "fetched", json: bundle };
}

/**
 * Today's Edition of the reader's own Paper, printed on the phone from the day's story pool (item 4), in the
 * shape of a fetched Edition, so saving, offline reading and the notices work as for a Starter Paper. Our server is
 * asked for the pool alone, whatever the Paper holds: the reader's rules and own sources never reach it.
 */
export function ownEditionSource(dependencies: OwnEditionDependencies): (delivery: number) => Promise<FetchedJson> {
  return async (delivery) => {
    const [fetched, readerFeeds] = await Promise.all([
      dependencies.fetchPool(delivery),
      askReaderFeeds(delivery, dependencies),
    ]);
    try {
      return fetched.kind === "fetched" ? await printFrom(delivery, fetched, readerFeeds, dependencies) : fetched;
    } finally {
      readerFeeds?.asked?.cancel();
    }
  };
}

/**
 * The reader's own Paper from the newest pool, when they ask for one (spec 021, step 3). The publishers they added are
 * asked after it, and once for each pool, so at most once an hour. The reader is waiting for this paper, so a site
 * gets all of its time.
 */
export function ownEditionNow(
  dependencies: OwnEditionDependencies,
  fetchLatestPool: () => Promise<FetchedJson>,
): () => Promise<FetchedJson> {
  const { inAllMs } = dependencies.feeds.patience;
  const patient = {
    ...dependencies,
    feeds: { ...dependencies.feeds, patience: { inAllMs, afterPoolMs: inAllMs } },
  };
  return async () => {
    const fetched = await fetchLatestPool();
    if (fetched.kind !== "fetched") {
      return fetched;
    }
    const readerFeeds = await readerFeedsOf(patient);
    const cutoff = poolCutoff(fetched.json) ?? 0;
    return printFrom(cutoff, fetched, readerFeeds?.memory.askedFor === cutoff ? null : readerFeeds, patient);
  };
}
