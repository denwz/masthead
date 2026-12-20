import { and, eq, inArray, lt, notInArray, or } from "drizzle-orm";

import { article, fetchLog, source, type Database, type FetchOutcome, fetchOutcomes } from "@slowpaper/db";

import { nextAttemptAfterFailure } from "./Backoff.ts";
import type { CatalogueSource } from "./Catalogue.ts";
import { fetchFeed, politeLimits, type FetchLimits, type FetchResult } from "./FetchFeed.ts";
import type { Clock, HostQueue } from "./HostQueue.ts";
import { normaliseItem, type NormalisedArticle } from "./Normalise.ts";
import { FeedParseError, parseFeedDocument } from "./ParseFeed.ts";
import type { RobotsCheck } from "./Robots.ts";

/** Articles are kept for a month: long enough for the measurement week and its report. */
export const retentionDays = 30;

export type PassOptions = {
  db: Database;
  catalogue: CatalogueSource[];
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
};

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
    await db
      .update(source)
      .set({
        ...entry,
        status: current.status === "paused" || feedMoved ? "active" : current.status,
        ...(feedMoved ? { etag: null, lastModified: null, nextFetchAfter: null, consecutiveFailures: 0 } : {}),
      })
      .where(eq(source.id, entry.id));
  }
  const listed = catalogue.map((entry) => entry.id);
  await db
    .update(source)
    .set({ status: "paused" })
    .where(and(eq(source.status, "active"), listed.length === 0 ? undefined : notInArray(source.id, listed)));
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

function failed(row: SourceRow, now: Date, until: Date | null = null): Partial<SourceRow> {
  const consecutiveFailures = row.consecutiveFailures + 1;
  return { consecutiveFailures, nextFetchAfter: until ?? nextAttemptAfterFailure(consecutiveFailures, now) };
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

  const attempt = await recordResult(row, result, startedAt, options);
  if (attempt.error !== null) {
    log(
      `${row.id}: ${attempt.outcome}${attempt.httpStatus === null ? "" : ` (${attempt.httpStatus})`}: ${attempt.error}`,
    );
  }
  await db.insert(fetchLog).values({ sourceId: row.id, startedAt, durationMs, ...attempt });
  return attempt;
}

async function recordResult(row: SourceRow, result: FetchResult, at: Date, options: PassOptions): Promise<Attempt> {
  const { db, log } = options;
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
        .set(failed(row, at, result.until))
        .where(eq(source.id, row.id));
      return {
        outcome: "error",
        httpStatus: result.status,
        ...none,
        error: `Asked to retry later${result.until === null ? "" : `, after ${result.until.toISOString()}`}`,
      };
    case "error":
      await db.update(source).set(failed(row, at)).where(eq(source.id, row.id));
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
      const articles = items.flatMap((item) => normaliseItem(item, { feedUrl: row.feedUrl, seenAt: at }) ?? []);
      const newCount = await storeArticles(db, row.id, articles, at);
      await db
        .update(source)
        .set({ ...result.validators, consecutiveFailures: 0, nextFetchAfter: null })
        .where(eq(source.id, row.id));
      return { outcome: "fetched", httpStatus: result.status, itemCount: items.length, newCount, error: null };
    }
  }
}

/** One polite pass over every active source in the catalogue. */
export async function runPass(options: PassOptions): Promise<PassSummary> {
  const { db, catalogue, clock } = options;
  const passStartedAt = new Date(clock.now());

  await syncCatalogue(db, catalogue);
  const active = await db.select().from(source).where(eq(source.status, "active"));
  const attempts = await Promise.all(active.map((row) => ingestSource(row, options)));

  const cutoff = new Date(passStartedAt.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const deleted = await db.delete(article).where(lt(article.firstSeenAt, cutoff)).returning({ id: article.id });

  const outcomes = Object.fromEntries(
    fetchOutcomes.map((outcome) => [outcome, attempts.filter((attempt) => attempt.outcome === outcome).length]),
  ) as Record<FetchOutcome, number>;
  return {
    outcomes,
    newArticles: attempts.reduce((sum, attempt) => sum + attempt.newCount, 0),
    deletedArticles: deleted.length,
  };
}
