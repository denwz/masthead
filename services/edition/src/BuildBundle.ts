import {
  type Article,
  assembleEdition,
  clusterArticles,
  constants,
  type Edition,
  type EditionBundle,
  indexStoriesBySource,
  storiesForPaper,
  toEditionBundle,
} from "@masthead/core";
import { article, type Database, source } from "@masthead/db";
import { and, eq, gt, inArray, lte } from "drizzle-orm";

import { paperFrom, type ProvisionalPaper } from "./Paper.ts";

/**
 * Builds one Edition of a Paper from the catalogue in the database, and packs it for the app. Its window
 * starts at the previous Edition's cutoff, so nothing printed then is printed again; with no previous
 * Edition it covers the day before. Articles first seen up to a clustering window before that are read
 * too, so a Story keeps the key of its first article.
 */
export async function buildEditionBundle(
  db: Database,
  definition: ProvisionalPaper,
  cutoff: number,
  previousEdition: Edition | null = null,
): Promise<EditionBundle> {
  const catalogue = await db
    .select({ id: source.id, publisher: source.publisher, papers: source.papers })
    .from(source)
    .where(eq(source.status, "active"));
  const paper = paperFrom(definition, catalogue);
  const sourceIds = paper.sources.map((entry) => entry.sourceId);
  const windowStart = previousEdition?.cutoff ?? cutoff - constants.firstEditionLookbackMs;
  const earliest = windowStart - constants.clusterWindowMs;

  const rows =
    sourceIds.length === 0
      ? []
      : await db
          .select()
          .from(article)
          .where(
            and(
              inArray(article.sourceId, sourceIds),
              gt(article.firstSeenAt, new Date(earliest)),
              lte(article.firstSeenAt, new Date(cutoff)),
            ),
          );
  const articles: Article[] = rows.map((row) => ({
    id: String(row.id),
    sourceId: row.sourceId,
    canonicalUrl: row.canonicalUrl,
    title: row.title,
    standfirst: row.standfirst,
    excerptTruncated: row.excerptTruncated,
    byline: row.byline,
    imageUrl: row.imageUrl,
    imageWidth: row.imageWidth,
    publishedAt: row.publishedAt.getTime(),
    firstSeenAt: row.firstSeenAt.getTime(),
  }));

  const stories = storiesForPaper(indexStoriesBySource(clusterArticles(articles, [])), paper);
  const edition = assembleEdition(paper, stories, previousEdition, cutoff);
  const names = Object.fromEntries(catalogue.map((entry) => [entry.id, entry.publisher]));
  return toEditionBundle(paper, edition, names);
}
