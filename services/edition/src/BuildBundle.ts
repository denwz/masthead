import {
  type Article,
  assembleEdition,
  clusterArticles,
  constants,
  type Edition,
  type EditionBundle,
  editionDate,
  indexStoriesBySource,
  paperOf,
  type StarterPaper,
  storiesForPaper,
  type StoryPool,
  storyPoolVersion,
  toEditionBundle,
} from "@slowpaper/core";
import { article, type Database, source } from "@slowpaper/db";
import { and, eq, gt, inArray, lte } from "drizzle-orm";

/** All that the assembly reads; an article's full text is fetched only for the stories that need it. */
const articleColumns = {
  id: article.id,
  sourceId: article.sourceId,
  canonicalUrl: article.canonicalUrl,
  title: article.title,
  standfirst: article.standfirst,
  excerptTruncated: article.excerptTruncated,
  byline: article.byline,
  imageUrl: article.imageUrl,
  imageWidth: article.imageWidth,
  publishedAt: article.publishedAt,
  firstSeenAt: article.firstSeenAt,
};

/** The sources' articles first seen after `earliest` and up to `cutoff`. */
async function articlesSeen(db: Database, sourceIds: string[], earliest: number, cutoff: number): Promise<Article[]> {
  const rows =
    sourceIds.length === 0
      ? []
      : await db
          .select(articleColumns)
          .from(article)
          .where(
            and(
              inArray(article.sourceId, sourceIds),
              gt(article.firstSeenAt, new Date(earliest)),
              lte(article.firstSeenAt, new Date(cutoff)),
            ),
          );
  return rows.map((row) => ({
    ...row,
    id: String(row.id),
    publishedAt: row.publishedAt.getTime(),
    firstSeenAt: row.firstSeenAt.getTime(),
  }));
}

/**
 * Builds one Edition of a Paper from the catalogue in the database, and packs it for the app. Its window
 * starts at the previous Edition's cutoff, so nothing printed then is printed again; with no previous
 * Edition it covers the day before. Articles first seen up to a clustering window before that are read
 * too, so a Story keeps the key of its first article.
 */
export async function buildEditionBundle(
  db: Database,
  definition: StarterPaper,
  cutoff: number,
  previousEdition: Edition | null = null,
): Promise<EditionBundle> {
  const catalogue = await db
    .select({ id: source.id, publisher: source.publisher })
    .from(source)
    .where(eq(source.status, "active"));
  const paper = paperOf(definition, new Set(catalogue.map((entry) => entry.id)));
  const sourceIds = paper.sources.map((entry) => entry.sourceId);
  const windowStart = previousEdition?.cutoff ?? cutoff - constants.firstEditionLookbackMs;
  const earliest = windowStart - constants.clusterWindowMs;
  const articles = await articlesSeen(db, sourceIds, earliest, cutoff);
  const stories = storiesForPaper(indexStoriesBySource(clusterArticles(articles, [])), paper);
  const edition = assembleEdition(paper, stories, previousEdition, cutoff);
  const names = Object.fromEntries(catalogue.map((entry) => [entry.id, entry.publisher]));
  return toEditionBundle(paper, edition, names);
}

/**
 * The day's story pool (spec 009, item 4): every Story clustered from the active catalogue's articles, back
 * far enough for a reader's first Edition and its Stories' keys, with every active source's name. The phone
 * prints the reader's own Paper from it.
 */
export async function buildStoryPool(db: Database, cutoff: number, timezone: string): Promise<StoryPool> {
  const catalogue = await db
    .select({ id: source.id, publisher: source.publisher })
    .from(source)
    .where(eq(source.status, "active"));
  const earliest = cutoff - constants.firstEditionLookbackMs - constants.clusterWindowMs;
  const articles = await articlesSeen(
    db,
    catalogue.map((entry) => entry.id),
    earliest,
    cutoff,
  );
  return {
    version: storyPoolVersion,
    date: editionDate(cutoff, timezone),
    cutoff,
    sources: Object.fromEntries(catalogue.map((entry) => [entry.id, entry.publisher])),
    stories: clusterArticles(articles, []),
    textsPath: null,
  };
}
