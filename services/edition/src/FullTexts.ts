import {
  type EditionBundle,
  type FullText,
  type FullTexts,
  fullTextsVersion,
  hourStart,
  type StoryPool,
} from "@slowpaper/core";
import { article, type Database, source } from "@slowpaper/db";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";

import { editionRetentionMs, poolRetentionMs } from "./Schedule.ts";
import {
  type EditionStorage,
  fullTextSourcesPath,
  hourTextsPath,
  latestCacheControl,
  poolId,
  textsCacheControl,
  textsFolder,
  textsNamed,
} from "./Storage.ts";

const hourMs = 60 * 60 * 1000;

type Store = { db: Database; storage: EditionStorage };

/** The sources whose licence allows the whole story today: a paused one has left the catalogue. */
const allowed = and(ne(source.status, "paused"), eq(source.licenceMode, "feed_full_text"));

/** The ids of the articles an Edition prints. */
export function printedArticleIds({ edition: { frontPage, sections } }: EditionBundle): string[] {
  return [...frontPage, ...sections.flatMap((section) => section.items)].map((item) => item.article.id);
}

/** The ids of every article a reader's own Paper can print from the pool. */
export function pooledArticleIds(pool: StoryPool): string[] {
  return pool.stories.flatMap((story) => story.articles.map((entry) => entry.id));
}

/**
 * Writes the full texts of these articles for the hour's Edition or pool, and gives the file's path; null,
 * and no file, when none of them has one (docs/specs/014-full-stories.md, item 5).
 */
export async function publishFullTexts(
  { db, storage }: Store,
  paperId: string,
  hour: string,
  articleIds: readonly string[],
): Promise<string | null> {
  const rows =
    articleIds.length === 0
      ? []
      : await db
          .select({ id: article.id, fullText: article.fullText })
          .from(article)
          .innerJoin(source, eq(source.id, article.sourceId))
          .where(and(inArray(article.id, articleIds.map(Number)), isNotNull(article.fullText), allowed))
          .orderBy(article.id);
  if (rows.length === 0) {
    return null;
  }
  const texts: FullTexts = {
    version: fullTextsVersion,
    texts: Object.fromEntries(rows.map((row) => [String(row.id), row.fullText as FullText])),
  };
  const path = hourTextsPath(paperId, hour);
  await storage.put(path, `${JSON.stringify(texts)}\n`, { cacheControl: textsCacheControl, overwrite: true });
  return path;
}

/**
 * When a source no longer allows its whole stories, deletes every published file of full texts, whichever
 * source each text came from: until the next hour's files the app shows those stories as it shows the rest.
 * The last run's sources are kept beside the Editions, and are written last, so a run that stops halfway
 * leaves the work for the next. Gives whether anything was withdrawn.
 */
export async function withdrawFullTexts({ db, storage }: Store): Promise<boolean> {
  const rows = await db.select({ id: source.id }).from(source).where(allowed).orderBy(source.id);
  const json = `${JSON.stringify(rows.map((row) => row.id))}\n`;
  const before = await storage.get(fullTextSourcesPath);
  if (json === before || (before === null && rows.length === 0)) {
    return false;
  }
  const allowedNow = new Set(rows.map((row) => row.id));
  const withdrawn = before !== null && (JSON.parse(before) as string[]).some((id) => !allowedNow.has(id));
  if (withdrawn) {
    await storage.remove((await storage.list(textsFolder)).map((name) => `${textsFolder}/${name}`));
  }
  await storage.put(fullTextSourcesPath, json, { cacheControl: latestCacheControl, overwrite: true });
  return withdrawn;
}

/**
 * Deletes the full texts of hours whose Edition or pool has expired (spec 010, item 10). It asks storage what is
 * there, because a run that failed after writing the texts recorded no Edition to find them by.
 */
export async function removeExpiredTexts(storage: EditionStorage, now: number): Promise<void> {
  const expired = (await storage.list(textsFolder)).filter((name) => {
    const texts = textsNamed(name);
    const kept = texts?.paperId === poolId ? poolRetentionMs : editionRetentionMs;
    return texts !== null && hourStart(texts.hour) + hourMs <= now - kept;
  });
  await storage.remove(expired.map((name) => `${textsFolder}/${name}`));
}
