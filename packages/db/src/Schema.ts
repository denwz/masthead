import type { FullText } from "@slowpaper/core";
import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/** What we may store and show from a source (docs/specs/002-seed-sources.md, "Licence modes"). */
export const licenceModes = ["link_only", "feed_full_text", "agreement"] as const;
export type LicenceMode = (typeof licenceModes)[number];

export const sourceStatuses = ["active", "gone", "paused"] as const;
export type SourceStatus = (typeof sourceStatuses)[number];

export const fetchOutcomes = ["fetched", "not_modified", "skipped_robots", "skipped_backoff", "gone", "error"] as const;
export type FetchOutcome = (typeof fetchOutcomes)[number];

function oneOf(values: readonly string[]): ReturnType<typeof sql.raw> {
  return sql.raw(`(${values.map((value) => `'${value}'`).join(", ")})`);
}

const withZone = { withTimezone: true, mode: "date" } as const;

/*
 * Every table turns on row level security and has no policies. The services connect as the tables' owner, which
 * the policies do not bind, while Supabase's public Data API, reached with the anon key, can read and write nothing.
 */

export const source = pgTable(
  "source",
  {
    id: text().primaryKey(),
    publisher: text().notNull(),
    homepage: text().notNull(),
    feedUrl: text().notNull().unique(),
    papers: text().array().notNull(),
    language: text().notNull(),
    licenceMode: text().$type<LicenceMode>().notNull(),
    licenceEvidence: text().notNull(),
    status: text().$type<SourceStatus>().notNull().default("active"),
    etag: text(),
    lastModified: text(),
    nextFetchAfter: timestamp(withZone),
    consecutiveFailures: integer().notNull().default(0),
  },
  (table) => [
    check("source_licence_mode", sql`${table.licenceMode} in ${oneOf(licenceModes)}`),
    check("source_status", sql`${table.status} in ${oneOf(sourceStatuses)}`),
  ],
).enableRLS();

export const article = pgTable(
  "article",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    sourceId: text()
      .notNull()
      .references(() => source.id, { onDelete: "cascade" }),
    guid: text().notNull(),
    canonicalUrl: text().notNull(),
    title: text().notNull(),
    standfirst: text(),
    excerptTruncated: boolean().notNull().default(false),
    byline: text(),
    imageUrl: text(),
    imageWidth: integer(),
    publishedAt: timestamp(withZone).notNull(),
    publishedAtEstimated: boolean().notNull().default(false),
    firstSeenAt: timestamp(withZone).notNull().defaultNow(),
    fetchedAt: timestamp(withZone).notNull(),
    fullTextWords: integer(),
    /** The whole text, only from a `feed_full_text` source and only when all of it can be shown (spec 014). */
    fullText: jsonb().$type<FullText>(),
  },
  (table) => [
    unique("article_source_guid").on(table.sourceId, table.guid),
    unique("article_source_canonical_url").on(table.sourceId, table.canonicalUrl),
    index("article_first_seen_at").on(table.firstSeenAt),
  ],
).enableRLS();

export const fetchLog = pgTable(
  "fetch_log",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    sourceId: text()
      .notNull()
      .references(() => source.id, { onDelete: "cascade" }),
    startedAt: timestamp(withZone).notNull(),
    durationMs: integer().notNull(),
    httpStatus: integer(),
    outcome: text().$type<FetchOutcome>().notNull(),
    itemCount: integer().notNull().default(0),
    newCount: integer().notNull().default(0),
    error: text(),
  },
  (table) => [
    check("fetch_log_outcome", sql`${table.outcome} in ${oneOf(fetchOutcomes)}`),
    index("fetch_log_source_started_at").on(table.sourceId, table.startedAt),
  ],
).enableRLS();

/**
 * A published Edition: one per Paper and hour (docs/specs/010-your-morning.md), and for the story pool, whose
 * paper id is "pool". Never changed once written, except to note when retention removed its file. The times
 * give the on-time rate; the bundle itself lives in storage at `path`. Rows from before hourly Editions
 * (spec 005) have no hour: one per Paper and date, kept as they are.
 */
export const edition = pgTable(
  "edition",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    paperId: text().notNull(),
    date: text().notNull(),
    /** The UTC hour of the run, "YYYY-MM-DDTHH"; null on rows from before hourly Editions. */
    hour: text(),
    cutoff: timestamp(withZone).notNull(),
    builtAt: timestamp(withZone).notNull(),
    publishedAt: timestamp(withZone).notNull(),
    path: text().notNull(),
    /** When retention deleted the file at `path` (spec 010, item 10); null while it is there. */
    removedAt: timestamp(withZone),
  },
  (table) => [
    unique("edition_paper_hour").on(table.paperId, table.hour),
    check("edition_date_format", sql`${table.date} ~ '^\\d{4}-\\d{2}-\\d{2}$'`),
    check("edition_hour_format", sql`${table.hour} ~ '^\\d{4}-\\d{2}-\\d{2}T([01]\\d|2[0-3])$'`),
  ],
).enableRLS();
