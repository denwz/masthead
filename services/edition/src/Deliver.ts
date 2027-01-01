import { createHash } from "node:crypto";

import {
  constants,
  type Edition,
  type EditionBundle,
  editionHour,
  hourStart,
  parseEditionBundle,
  parseShelf,
  type PublishedSiteLists,
  printShelf,
  type Shelf,
  type SiteLists,
  siteListsPath,
  type StarterPaper,
  type StoryPool,
} from "@slowpaper/core";
import { type Database, edition } from "@slowpaper/db";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or } from "drizzle-orm";

import { buildEditionBundle, buildStoryPool } from "./BuildBundle.ts";
import {
  pooledArticleIds,
  printedArticleIds,
  publishFullTexts,
  removeExpiredTexts,
  withdrawFullTexts,
} from "./FullTexts.ts";
import { editionRetentionMs, hourCutoff, isDatedHour, minutesLate, poolRetentionMs } from "./Schedule.ts";
import { recordWithdrawnSources, withdrawSources } from "./WithdrawnSources.ts";
import {
  datedCacheControl,
  datedPath,
  type EditionStorage,
  hourPath,
  latestCacheControl,
  latestPath,
  poolId,
  shelfPath,
} from "./Storage.ts";

export type DeliveryDependencies = {
  db: Database;
  storage: EditionStorage;
  papers: readonly StarterPaper[];
  /** The sources whose publisher asked us to stop (spec 015, item 5). */
  withdrawnSources: readonly string[];
  /** The news sites we suggest per country (spec 022, item 8). */
  siteLists: SiteLists;
  clock: () => number;
  /** The hour to deliver; the hour of the clock when not given. */
  hour?: string;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** What a run did, for its log. */
  note: (message: string) => void;
};

export type DeliveryReport = {
  /** The UTC hour of the run, "YYYY-MM-DDTHH": every Edition it publishes is that hour's. */
  hour: string;
  published: { paperId: string; storyCount: number }[];
  /** Papers whose build failed in this run: their Edition for the hour is missing, so the run fails. */
  failed: { paperId: string }[];
  /** Editions and pools published after the hour's on-time mark: the run fails once (spec 010, item 9). */
  publishedLate: { paperId: string; minutesLate: number }[];
  /** What became of `papers/shelf.json`: a failure fails the run, after every Paper has had its turn. */
  shelf: "written" | "unchanged" | "failed";
  /** What became of the hour's story pool: a failure fails the run, after every Paper has had its turn. */
  pool: "published" | "unchanged" | "failed";
  /** What became of the lists of suggested sites. They are written with the hour's pool, which names what they hold. */
  siteLists: "written" | "unchanged" | "failed";
  /**
   * Papers, or the pool, published without the full texts they should have (spec 014), and "withdrawal" when the
   * texts of a source that no longer allows them could not be deleted: each fails the run.
   */
  textsFailed: string[];
  /** Whether withdrawn sources were taken out of the published files: a failure fails the run, and the next tries again. */
  withdrawal: "done" | "unchanged" | "failed";
  /** How many expired hourly files retention deleted, or "failed", which fails the run last of all. */
  removed: number | "failed";
  /**
   * Hours no run has published, between each Edition or pool of this run and the one before it. They fail this
   * run only, so an hour that never ran raises one alarm.
   */
  missed: { paperId: string; hours: string[] }[];
};

const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;

/** Rows of hourly Editions from the day before this long before the hour are the previous Edition. */
const previousBeforeMs = 23 * hourMs;

async function isPublished(db: Database, paperId: string, hour: string): Promise<boolean> {
  const rows = await db
    .select({ id: edition.id })
    .from(edition)
    .where(and(eq(edition.paperId, paperId), eq(edition.hour, hour)));
  return rows.length > 0;
}

/** Whether a later hour is already published, as when a fallback run fills in an earlier one. */
async function isSuperseded(db: Database, paperId: string, hour: string): Promise<boolean> {
  const rows = await db
    .select({ id: edition.id })
    .from(edition)
    .where(and(eq(edition.paperId, paperId), gt(edition.hour, hour)))
    .limit(1);
  return rows.length > 0;
}

/** The hours before this one without an Edition, back to the last that has one; none before a Paper's first. */
async function missedHours(db: Database, paperId: string, hour: string): Promise<string[]> {
  const [previous] = await db
    .select({ hour: edition.hour })
    .from(edition)
    .where(and(eq(edition.paperId, paperId), lt(edition.hour, hour)))
    .orderBy(desc(edition.hour))
    .limit(1);
  const hours: string[] = [];
  if (previous?.hour) {
    for (let start = hourStart(previous.hour) + hourMs; start < hourStart(hour); start += hourMs) {
      hours.push(editionHour(start));
    }
  }
  return hours;
}

/** An Edition as published, read back from storage; null, and a line in the log, when it is missing or unusable. */
async function publishedEdition(
  { storage, log }: DeliveryDependencies,
  paperId: string,
  path: string,
): Promise<Edition | null> {
  const text = await storage.get(path);
  if (text === null) {
    log(`The previous Edition of ${paperId} is missing from ${storage.description} at ${path}`);
    return null;
  }
  const parsed = parseEditionBundle(JSON.parse(text));
  if (!parsed.ok) {
    log(`The previous Edition of ${paperId} at ${path} is unusable: ${parsed.reason}`);
    return null;
  }
  logUnknownReasons(log, parsed.unknownReasons, path);
  return parsed.bundle.edition;
}

/**
 * What this hour's Edition doesn't repeat. The previous one, whose stories are no longer new, is the latest cut off
 * more than 23 hours before the hour began: the same hour's Edition the day before (spec 010, item 1). The earlier
 * ones are the same hour's on the days before that, whose stories don't fill a place (spec 015).
 */
async function lastEditions(
  dependencies: DeliveryDependencies,
  paperId: string,
  hour: string,
): Promise<{ previous: Edition | null; earlier: Edition[] }> {
  const paths = new Set<string>();
  for (let day = 0; day < constants.editionsNotRepeated; day += 1) {
    const before = hourStart(hour) - previousBeforeMs - day * dayMs;
    const [row] = await dependencies.db
      .select({ path: edition.path })
      .from(edition)
      .where(and(eq(edition.paperId, paperId), lt(edition.cutoff, new Date(before))))
      .orderBy(desc(edition.cutoff))
      .limit(1);
    if (row !== undefined) {
      paths.add(row.path);
    }
  }
  const [previousPath, ...earlierPaths] = paths;
  const previous = previousPath === undefined ? null : await publishedEdition(dependencies, paperId, previousPath);
  const earlier: Edition[] = [];
  for (const path of earlierPaths) {
    const found = await publishedEdition(dependencies, paperId, path);
    if (found !== null) {
      earlier.push(found);
    }
  }
  return { previous, earlier };
}

/** A bundle written by a newer build can carry reasons this one does not read; they are left out (spec 008, item 6). */
function logUnknownReasons(log: (line: string) => void, kinds: string[], path: string): void {
  if (kinds.length > 0) {
    log(`Left out reasons this build does not read (${kinds.join(", ")}) in ${path}`);
  }
}

/**
 * Writes an hour's file unless an earlier run already did, and gives the text that stands there: a run that
 * stopped after storing it but before recording it published that copy, which is kept as it is.
 */
async function putHour(storage: EditionStorage, path: string, json: string): Promise<string> {
  if ((await storage.put(path, json, { cacheControl: datedCacheControl, overwrite: false })) === "exists") {
    return (await storage.get(path)) as string;
  }
  return json;
}

/** Publishes full texts and gives their path. A Paper is never held up by them: without them it is as it was. */
async function textsPathFor(
  dependencies: DeliveryDependencies,
  report: DeliveryReport,
  paperId: string,
  hour: string,
  articleIds: readonly string[],
): Promise<string | null> {
  try {
    return await publishFullTexts(dependencies, paperId, hour, articleIds);
  } catch (cause) {
    dependencies.log(`Publishing the full texts of ${paperId} for ${hour}Z failed`, cause);
    report.textsFailed.push(paperId);
    return null;
  }
}

/**
 * Builds and publishes one Paper's Edition for the hour: at its hourly path, as the latest unless a later hour
 * is already published, and as its dated Edition when it is the first of the day to serve the Paper's own
 * delivery time (spec 010, item 10).
 */
async function publish(
  dependencies: DeliveryDependencies,
  report: DeliveryReport,
  paper: StarterPaper,
  hour: string,
): Promise<{ storyCount: number; publishedAt: number }> {
  const { db, storage, clock } = dependencies;
  const cutoff = hourCutoff(hour, clock());
  const { previous, earlier } = await lastEditions(dependencies, paper.id, hour);
  const built = await buildEditionBundle(db, paper, cutoff, previous, earlier);
  const textsPath = await textsPathFor(dependencies, report, paper.id, hour, printedArticleIds(built));
  const bundle: EditionBundle = { ...built, textsPath };
  const builtAt = clock();
  const path = hourPath(paper.id, hour);
  const json = await putHour(storage, path, `${JSON.stringify(bundle)}\n`);
  const parsed = parseEditionBundle(JSON.parse(json));
  if (!parsed.ok) {
    throw new Error(`The Edition already stored at ${path} is unusable: ${parsed.reason}`);
  }
  const printed = parsed.bundle;
  if (isDatedHour(paper, hour)) {
    await storage.put(datedPath(paper.id, printed.date), json, { cacheControl: datedCacheControl, overwrite: false });
  }
  if (!(await isSuperseded(db, paper.id, hour))) {
    await storage.put(latestPath(paper.id), json, { cacheControl: latestCacheControl, overwrite: true });
  }
  const publishedAt = clock();
  await db.insert(edition).values({
    paperId: paper.id,
    date: printed.date,
    hour,
    cutoff: new Date(printed.edition.cutoff),
    builtAt: new Date(builtAt),
    publishedAt: new Date(publishedAt),
    path,
  });
  return { storyCount: printed.edition.storyCount, publishedAt };
}

/** A Paper's latest Edition in storage; null when there is none yet, or it is unusable. */
async function latestEdition({ storage, log }: DeliveryDependencies, paperId: string): Promise<EditionBundle | null> {
  const text = await storage.get(latestPath(paperId));
  if (text === null) {
    return null;
  }
  const parsed = parseEditionBundle(JSON.parse(text));
  if (!parsed.ok) {
    log(`The latest Edition of ${paperId} is unusable for the shelf: ${parsed.reason}`);
    return null;
  }
  logUnknownReasons(log, parsed.unknownReasons, latestPath(paperId));
  return parsed.bundle;
}

/** The shelf as last written, whose front pages a quiet Paper keeps; null before the first. */
async function currentShelf({ storage, log }: DeliveryDependencies): Promise<{ text: string; shelf: Shelf } | null> {
  const text = await storage.get(shelfPath);
  if (text === null) {
    return null;
  }
  const parsed = parseShelf(JSON.parse(text));
  if (!parsed.ok) {
    log(`The shelf in storage is unusable and is written afresh: ${parsed.reason}`);
    return null;
  }
  return { text, shelf: parsed.shelf };
}

/**
 * Writes `papers/shelf.json` from every Paper's latest Edition (spec 007, item 3), so the shelf shows the
 * lead each Edition opens with. A Paper with no stories keeps the front page the shelf already had
 * (decision 11), unless that may show a story of a source just withdrawn. Written only when it changes, so a run with nothing new leaves the file alone.
 */
async function writeShelf(
  dependencies: DeliveryDependencies,
  keepsFrontPages: boolean,
): Promise<"written" | "unchanged"> {
  const latest = new Map<string, EditionBundle>();
  for (const paper of dependencies.papers) {
    const bundle = await latestEdition(dependencies, paper.id);
    if (bundle !== null) {
      latest.set(paper.id, bundle);
    }
  }
  const previous = await currentShelf(dependencies);
  const json = `${JSON.stringify(printShelf(dependencies.papers, latest, keepsFrontPages && previous !== null ? previous.shelf : null))}\n`;
  if (json === previous?.text) {
    return "unchanged";
  }
  await dependencies.storage.put(shelfPath, json, { cacheControl: latestCacheControl, overwrite: true });
  dependencies.note("Wrote the shelf.");
  return "written";
}

/**
 * Writes the lists of suggested sites when they changed (spec 022, item 8), and gives the name the pool carries for
 * what they hold; null when that failed. The pool is never held up by them: a phone keeps the lists it has.
 */
async function writeSiteLists(
  { storage, siteLists, log, note }: DeliveryDependencies,
  report: DeliveryReport,
): Promise<string | null> {
  const name = createHash("sha256").update(JSON.stringify(siteLists)).digest("hex").slice(0, 16);
  const published: PublishedSiteLists = { ...siteLists, name };
  const json = `${JSON.stringify(published)}\n`;
  try {
    if ((await storage.get(siteListsPath)) !== json) {
      await storage.put(siteListsPath, json, { cacheControl: latestCacheControl, overwrite: true });
      report.siteLists = "written";
      note("Wrote the lists of suggested sites.");
    }
    return name;
  } catch (cause) {
    log("Writing the lists of suggested sites failed", cause);
    report.siteLists = "failed";
    return null;
  }
}

/**
 * Publishes the hour's story pool (spec 010, item 2), unless it is already published: at its hourly path, and
 * as the latest unless a later hour is already published. Its date is the Starter Papers' local day.
 */
async function publishPool(
  dependencies: DeliveryDependencies,
  report: DeliveryReport,
  hour: string,
): Promise<{ result: "published" | "unchanged"; publishedAt: number }> {
  const { db, storage, clock, papers } = dependencies;
  if (await isPublished(db, poolId, hour)) {
    return { result: "unchanged", publishedAt: clock() };
  }
  const cutoff = hourCutoff(hour, clock());
  const built = await buildStoryPool(db, cutoff, papers[0]?.timezone ?? "UTC");
  const textsPath = await textsPathFor(dependencies, report, poolId, hour, pooledArticleIds(built));
  const pool: StoryPool = { ...built, textsPath, siteLists: await writeSiteLists(dependencies, report) };
  const builtAt = clock();
  const path = hourPath(poolId, hour);
  const json = await putHour(storage, path, `${JSON.stringify(pool)}\n`);
  if (!(await isSuperseded(db, poolId, hour))) {
    await storage.put(latestPath(poolId), json, { cacheControl: latestCacheControl, overwrite: true });
  }
  const publishedAt = clock();
  await db.insert(edition).values({
    paperId: poolId,
    date: pool.date,
    hour,
    cutoff: new Date(cutoff),
    builtAt: new Date(builtAt),
    publishedAt: new Date(publishedAt),
    path,
  });
  dependencies.note(
    `Published the story pool for ${hour}Z: ${pool.stories.length} stories, ${Math.round(json.length / 1024)} KB.`,
  );
  return { result: "published", publishedAt };
}

/**
 * Deletes hourly Editions older than 7 days and hourly pools older than 2 (spec 010, item 10), and notes on each
 * row that its file is gone. Dated Editions are kept.
 */
async function removeExpired(dependencies: DeliveryDependencies, now: number): Promise<number> {
  const { db, storage } = dependencies;
  const expired = await db
    .select({ id: edition.id, path: edition.path })
    .from(edition)
    .where(
      and(
        isNotNull(edition.hour),
        isNull(edition.removedAt),
        or(
          and(eq(edition.paperId, poolId), lt(edition.cutoff, new Date(now - poolRetentionMs))),
          and(ne(edition.paperId, poolId), lt(edition.cutoff, new Date(now - editionRetentionMs))),
        ),
      ),
    );
  if (expired.length === 0) {
    return 0;
  }
  await storage.remove(expired.map((row) => row.path));
  await db
    .update(edition)
    .set({ removedAt: new Date(now) })
    .where(
      inArray(
        edition.id,
        expired.map((row) => row.id),
      ),
    );
  dependencies.note(`Deleted ${expired.length} expired hourly files.`);
  return expired.length;
}

/**
 * One hourly run (spec 010, item 3): withdraws full texts that are no longer allowed (spec 014), publishes every
 * Paper's Edition for the hour that is not yet published, then the hour's story pool and the shelf of Starter
 * Papers (spec 007), then deletes what has expired. Says which Editions it published late, and which hours before
 * its own were missed. Safe to run again within the hour: it builds only what is missing.
 */
export async function deliver(dependencies: DeliveryDependencies): Promise<DeliveryReport> {
  const hour = dependencies.hour ?? editionHour(dependencies.clock());
  const report: DeliveryReport = {
    hour,
    published: [],
    failed: [],
    publishedLate: [],
    shelf: "unchanged",
    pool: "unchanged",
    siteLists: "unchanged",
    textsFailed: [],
    withdrawal: "unchanged",
    removed: 0,
    missed: [],
  };
  try {
    if (await withdrawFullTexts(dependencies)) {
      dependencies.note("A source no longer allows its whole stories: deleted every published file of full texts.");
    }
  } catch (cause) {
    dependencies.log("Withdrawing full texts failed", cause);
    report.textsFailed.push("withdrawal");
  }
  for (const paper of dependencies.papers) {
    if (await isPublished(dependencies.db, paper.id, hour)) {
      continue;
    }
    try {
      const { storyCount, publishedAt } = await publish(dependencies, report, paper, hour);
      report.published.push({ paperId: paper.id, storyCount });
      dependencies.note(`Published ${paper.name} for ${hour}Z: ${storyCount} stories.`);
      const late = minutesLate(hour, publishedAt);
      if (late > 0) {
        report.publishedLate.push({ paperId: paper.id, minutesLate: late });
      }
    } catch (cause) {
      dependencies.log(`Building ${paper.name} for ${hour}Z failed`, cause);
      report.failed.push({ paperId: paper.id });
    }
  }
  try {
    const { result, publishedAt } = await publishPool(dependencies, report, hour);
    report.pool = result;
    const late = minutesLate(hour, publishedAt);
    if (result === "published" && late > 0) {
      report.publishedLate.push({ paperId: poolId, minutesLate: late });
    }
  } catch (cause) {
    dependencies.log("Publishing the story pool failed", cause);
    report.pool = "failed";
  }
  try {
    const changed = await withdrawSources(dependencies, dependencies.withdrawnSources);
    if (changed !== null) {
      report.withdrawal = "done";
      dependencies.note(`Took the stories of withdrawn sources out of ${changed} published files.`);
    }
  } catch (cause) {
    dependencies.log("Withdrawing sources failed", cause);
    report.withdrawal = "failed";
  }
  try {
    report.shelf = await writeShelf(dependencies, report.withdrawal === "unchanged");
  } catch (cause) {
    dependencies.log("Writing the shelf failed", cause);
    report.shelf = "failed";
  }
  if (report.withdrawal !== "failed" && report.shelf !== "failed") {
    try {
      await recordWithdrawnSources(dependencies.storage, dependencies.withdrawnSources);
    } catch (cause) {
      dependencies.log("Recording the withdrawn sources failed", cause);
      report.withdrawal = "failed";
    }
  }
  try {
    report.removed = await removeExpired(dependencies, dependencies.clock());
    await removeExpiredTexts(dependencies.storage, dependencies.clock());
  } catch (cause) {
    dependencies.log("Deleting expired hourly files failed", cause);
    report.removed = "failed";
  }
  const publishedNow = report.published.map(({ paperId }) => paperId);
  for (const paperId of report.pool === "published" ? [...publishedNow, poolId] : publishedNow) {
    const hours = await missedHours(dependencies.db, paperId, hour);
    if (hours.length > 0) {
      report.missed.push({ paperId, hours });
    }
  }
  return report;
}
