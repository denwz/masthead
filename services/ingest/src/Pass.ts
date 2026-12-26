import { and, eq, inArray, isNotNull, lt, max, ne, notInArray, or } from "drizzle-orm";

import { article, fetchLog, source, type Database, type FetchOutcome, fetchOutcomes } from "@slowpaper/db";

import { nextAttemptAfterFailure } from "./Backoff.ts";
import type { CatalogueSource } from "./Catalogue.ts";
import { fetchFeed, politeLimits, type FetchLimits, type FetchResult } from "./FetchFeed.ts";
import type { Clock, HostQueue } from "./HostQueue.ts";
import { normaliseItem, type NormalisedArticle } from "./Normalise.ts";
import { FeedParseError, parseFeedDocument } from "./ParseFeed.ts";
import type { RobotsCheck } from "./Robots.ts";
import { withoutNul } from "./Text.ts";

/** How long an article is kept after its feed was last seen to list it. */
export const retentionDays = 30;

export type PassOptions = {
  db: Database;
  catalogue: CatalogueSource[];
  /** The sources whose publisher asked us to stop: everything stored from them is deleted (spec 015, item 5). */
  withdrawnSources: readonly string[];
  queue: HostQueue;
  robots: RobotsCheck;
  clock: Clock;
  log: (line: string) => void;
  limits?: FetchLimits;
};

export type PassSummary = {
  outcomes: Record<FetchOutcome, number>;
  newArticles: number;
  deletedArticles: number;
  /** How many sources the catalogue lists. */
  sources: number;
  /** The sources that gave nothing: an error, a wait after errors, a robots.txt refusal or a feed that is gone. */
  failing: string[];
};

/** Whether so few sources answered that someone must look: more than half of the catalogue is failing. */
export function mostSourcesFail({ failing, sources }: Pick<PassSummary, "failing" | "sources">): boolean {
  return failing.length * 2 > sources;
}

type SourceRow = typeof source.$inferSelect;

type Attempt = {
  outcome: FetchOutcome;
  httpStatus: number | null;
  itemCount: number;
  newCount: number;
  error: string | null;
};

async function syncCatalogue(db: Database, catalogue: CatalogueSource[]): Promise<void> {
  const existing = new Map((await db.select().from(source)).map((row) => [row.id, row]));
  for (const entry of catalogue) {
    const current = existing.get(entry.id);
    if (current === undefined) {
      await db.insert(source).values(entry);
      continue;
    }
    const feedMoved = current.feedUrl !== entry.feedUrl;
    // A feed that answers "not modified" would leave the stories we already have without their text.
    const readsAfresh = feedMoved || current.licenceMode !== entry.licenceMode;
    await db
      .update(source)
      .set({
        ...entry,
        status: current.status === "paused" || feedMoved ? "active" : current.status,
        ...(readsAfresh ? { etag: null, lastModified: null } : {}),
        ...(feedMoved ? { nextFetchAfter: null, consecutiveFailures: 0 } : {}),
      })
      .where(eq(source.id, entry.id));
  }
  const listed = catalogue.map((entry) => entry.id);
  await db
    .update(source)
    .set({ status: "paused" })
    .where(and(eq(source.status, "active"), listed.length === 0 ? undefined : notInArray(source.id, listed)));
  await forgetWithdrawnTexts(db);
  await forgetPictures(
    db,
    catalogue.filter((entry) => entry.withoutPictures).map((entry) => entry.id),
  );
}

/** Drops the full texts of a source that no longer allows them, or has left the catalogue (spec 014). */
async function forgetWithdrawnTexts(db: Database): Promise<void> {
  const withdrawn = db
    .select({ id: source.id })
    .from(source)
    .where(or(ne(source.licenceMode, "feed_full_text"), eq(source.status, "paused")));
  await db
    .update(article)
    .set({ fullText: null })
    .where(and(isNotNull(article.fullText), inArray(article.sourceId, withdrawn)));
}

/** Drops the pictures stored before their source was set to go without: an unchanged feed is not read again. */
async function forgetPictures(db: Database, sourceIds: string[]): Promise<void> {
  await db
    .update(article)
    .set({ imageUrl: null, imageWidth: null })
    .where(and(isNotNull(article.imageUrl), inArray(article.sourceId, sourceIds)));
}

/** Stores each article once per source: a second sighting updates it but keeps when it was first seen. */
async function storeArticles(
  db: Database,
  sourceId: string,
  articles: NormalisedArticle[],
  fetchedAt: Date,
): Promise<number> {
  const unique = [...new Map(articles.map((item) => [item.guid, item])).values()].filter(
    (item, index, all) => all.findIndex((other) => other.canonicalUrl === item.canonicalUrl) === index,
  );
  if (unique.length === 0) {
    return 0;
  }
  const known = await db
    .select({ id: article.id, guid: article.guid, canonicalUrl: article.canonicalUrl })
    .from(article)
    .where(
      and(
        eq(article.sourceId, sourceId),
        or(
          inArray(
            article.guid,
            unique.map((item) => item.guid),
          ),
          inArray(
            article.canonicalUrl,
            unique.map((item) => item.canonicalUrl),
          ),
        ),
      ),
    );

  let created = 0;
  for (const item of unique) {
    const match = known.find((row) => row.guid === item.guid || row.canonicalUrl === item.canonicalUrl);
    const { guid, canonicalUrl, publishedAt, publishedAtEstimated, ...latest } = item;
    if (match !== undefined) {
      await db
        .update(article)
        .set({ ...latest, fetchedAt })
        .where(eq(article.id, match.id));
      continue;
    }
    const inserted = await db
      .insert(article)
      .values({
        sourceId,
        guid,
        canonicalUrl,
        publishedAt,
        publishedAtEstimated,
        ...latest,
        firstSeenAt: fetchedAt,
        fetchedAt,
      })
      .onConflictDoNothing()
      .returning({ id: article.id });
    created += inserted.length;
  }
  return created;
}

function failed(
  row: SourceRow,
  now: Date,
  { until = null, answered = true }: { until?: Date | null; answered?: boolean } = {},
): Partial<SourceRow> {
  const consecutiveFailures = row.consecutiveFailures + 1;
  return { consecutiveFailures, nextFetchAfter: until ?? nextAttemptAfterFailure(consecutiveFailures, now, answered) };
}

/** The database's own complaint: the error around it repeats the whole query with its values. */
function storageProblem(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  return withoutNul(cause instanceof Error ? cause.message : String(cause));
}

async function ingestSource(row: SourceRow, options: PassOptions): Promise<Attempt> {
  const { db, queue, robots, clock, log, limits = politeLimits } = options;
  const now = new Date(clock.now());

  if (row.nextFetchAfter !== null && row.nextFetchAfter > now) {
    const skipped: Attempt = { outcome: "skipped_backoff", httpStatus: null, itemCount: 0, newCount: 0, error: null };
    await db.insert(fetchLog).values({ sourceId: row.id, startedAt: now, durationMs: 0, ...skipped });
    return skipped;
  }
  if (!(await robots(row.feedUrl))) {
    log(`${row.id}: robots.txt disallows ${row.feedUrl}`);
    const skipped: Attempt = { outcome: "skipped_robots", httpStatus: null, itemCount: 0, newCount: 0, error: null };
    await db.insert(fetchLog).values({ sourceId: row.id, startedAt: now, durationMs: 0, ...skipped });
    return skipped;
  }

  const { result, startedAt, durationMs } = await queue.run(new URL(row.feedUrl).host, async () => {
    const started = clock.now();
    const fetched: FetchResult = await fetchFeed(
      row.feedUrl,
      { etag: row.etag, lastModified: row.lastModified },
      { limits, now: new Date(started) },
    );
    return { result: fetched, startedAt: new Date(started), durationMs: Math.round(clock.now() - started) };
  });

  let attempt: Attempt;
  try {
    attempt = await recordResult(row, result, startedAt, options);
  } catch (error) {
    // One feed's odd value costs only that feed. With the database down this write fails too and ends the pass.
    await db.update(source).set(failed(row, startedAt)).where(eq(source.id, row.id));
    attempt = {
      outcome: "error",
      httpStatus: result.status,
      itemCount: 0,
      newCount: 0,
      error: `Could not be stored: ${storageProblem(error)}`,
    };
  }
  if (attempt.error !== null) {
    log(
      `${row.id}: ${attempt.outcome}${attempt.httpStatus === null ? "" : ` (${attempt.httpStatus})`}: ${attempt.error}`,
    );
  }
  await db.insert(fetchLog).values({ sourceId: row.id, startedAt, durationMs, ...attempt });
  return attempt;
}

async function recordResult(row: SourceRow, result: FetchResult, at: Date, options: PassOptions): Promise<Attempt> {
  const { db, catalogue, log } = options;
  const none = { itemCount: 0, newCount: 0 };

  switch (result.kind) {
    case "not_modified":
      await db.update(source).set({ consecutiveFailures: 0, nextFetchAfter: null }).where(eq(source.id, row.id));
      return { outcome: "not_modified", httpStatus: 304, ...none, error: null };
    case "gone":
      await db.update(source).set({ status: "gone" }).where(eq(source.id, row.id));
      return {
        outcome: "gone",
        httpStatus: 410,
        ...none,
        error: "The feed is gone (410); it will not be fetched again.",
      };
    case "retry_later":
      await db
        .update(source)
        .set(failed(row, at, { until: result.until }))
        .where(eq(source.id, row.id));
      return {
        outcome: "error",
        httpStatus: result.status,
        ...none,
        error: `Asked to retry later${result.until === null ? "" : `, after ${result.until.toISOString()}`}`,
      };
    case "error":
      await db
        .update(source)
        .set(failed(row, at, { answered: result.status !== null }))
        .where(eq(source.id, row.id));
      return { outcome: "error", httpStatus: result.status, ...none, error: result.message };
    case "ok": {
      let items;
      try {
        items = parseFeedDocument(result.body).items;
      } catch (error) {
        if (!(error instanceof FeedParseError)) {
          throw error;
        }
        await db.update(source).set(failed(row, at)).where(eq(source.id, row.id));
        return { outcome: "error", httpStatus: result.status, ...none, error: `Not a readable feed: ${error.message}` };
      }
      if (result.movedTo !== null) {
        log(`${row.id}: the feed has moved permanently to ${result.movedTo}; update the catalogue by hand.`);
      }
      const entry = catalogue.find(({ id }) => id === row.id);
      const { leavesOut, keepsOnly, archiveRecords, withoutPictures, fullText: terms } = entry ?? {};
      const context = { feedUrl: row.feedUrl, seenAt: at, terms, archiveRecords, withoutPictures };
      const articles = items
        .flatMap((item) => normaliseItem(item, context) ?? [])
        .filter(({ title, canonicalUrl, standfirst }) => {
          const words = [title, standfirst ?? ""];
          const isLeftOut = [...words, canonicalUrl].some((value) => leavesOut?.test(value));
          return !isLeftOut && (keepsOnly === undefined || words.some((value) => keepsOnly.test(value)));
        });
      const newCount = await storeArticles(db, row.id, articles, at);
      await db
        .update(source)
        .set({ ...result.validators, consecutiveFailures: 0, nextFetchAfter: null })
        .where(eq(source.id, row.id));
      return { outcome: "fetched", httpStatus: result.status, itemCount: items.length, newCount, error: null };
    }
  }
}

/**
 * Deletes articles last listed before the cutoff, but never one its feed still listed when the feed was last
 * read: deleting that would store it again as new. A feed that answers 304 or fails says nothing new about its
 * list. Sources no longer fetched have no list to wait for.
 */
async function deleteUnlisted(db: Database, cutoff: Date): Promise<number> {
  const lastRead = db
    .select({ sourceId: fetchLog.sourceId, at: max(fetchLog.startedAt).as("at") })
    .from(fetchLog)
    .where(eq(fetchLog.outcome, "fetched"))
    .groupBy(fetchLog.sourceId)
    .as("last_read");
  const expired = db
    .select({ id: article.id })
    .from(article)
    .innerJoin(source, eq(source.id, article.sourceId))
    .leftJoin(lastRead, eq(lastRead.sourceId, article.sourceId))
    .where(and(lt(article.fetchedAt, cutoff), or(ne(source.status, "active"), lt(article.fetchedAt, lastRead.at))));
  return (await db.delete(article).where(inArray(article.id, expired)).returning({ id: article.id })).length;
}

/** One polite pass over every active source in the catalogue. */
export async function runPass(options: PassOptions): Promise<PassSummary> {
  const { db, catalogue, withdrawnSources, clock } = options;
  const passStartedAt = new Date(clock.now());

  // Their articles and fetch log go with them.
  await db.delete(source).where(inArray(source.id, [...withdrawnSources]));
  await syncCatalogue(db, catalogue);
  const active = await db.select().from(source).where(eq(source.status, "active"));
  const attempts = await Promise.all(active.map((row) => ingestSource(row, options)));
  const deletedArticles = await deleteUnlisted(
    db,
    new Date(passStartedAt.getTime() - retentionDays * 24 * 60 * 60 * 1000),
  );

  const answered = new Set(
    active
      .filter((_, index) => ["fetched", "not_modified"].includes(attempts[index]?.outcome ?? ""))
      .map((row) => row.id),
  );
  const outcomes = Object.fromEntries(
    fetchOutcomes.map((outcome) => [outcome, attempts.filter((attempt) => attempt.outcome === outcome).length]),
  ) as Record<FetchOutcome, number>;
  return {
    outcomes,
    newArticles: attempts.reduce((sum, attempt) => sum + attempt.newCount, 0),
    deletedArticles,
    sources: catalogue.length,
    failing: catalogue.map((entry) => entry.id).filter((id) => !answered.has(id)),
  };
}
