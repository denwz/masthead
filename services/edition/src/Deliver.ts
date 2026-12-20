import {
  type Edition,
  type EditionBundle,
  parseEditionBundle,
  parseShelf,
  printShelf,
  type Shelf,
  type StarterPaper,
} from "@slowpaper/core";
import { type Database, edition } from "@slowpaper/db";
import { and, desc, eq, lt } from "drizzle-orm";

import { buildEditionBundle, buildStoryPool } from "./BuildBundle.ts";
import { isDue, isLate, minutesLate, todayFor } from "./Schedule.ts";
import {
  datedCacheControl,
  datedPath,
  type EditionStorage,
  latestCacheControl,
  latestPath,
  poolId,
  shelfPath,
} from "./Storage.ts";

export type DeliveryDependencies = {
  db: Database;
  storage: EditionStorage;
  papers: readonly StarterPaper[];
  clock: () => number;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** What a run did, for its log. */
  note: (message: string) => void;
};

export type DeliveryReport = {
  published: { paperId: string; date: string; storyCount: number }[];
  /** Papers whose build failed in this run; the next run tries again. */
  failed: { paperId: string; date: string }[];
  /** Papers whose delivery time has passed with no Edition for today. */
  late: { paperId: string; date: string }[];
  /** Editions this run published after their delivery time: they missed it, so the run fails once. */
  publishedLate: { paperId: string; date: string; minutesLate: number }[];
  /** What became of `papers/shelf.json`: a failure fails the run, after every Paper has had its turn. */
  shelf: "written" | "unchanged" | "failed";
  /** What became of today's story pool: a failure fails the run, after every Paper has had its turn. */
  pool: "published" | "unchanged" | "notDue" | "failed";
};

async function isPublished(db: Database, paperId: string, date: string): Promise<boolean> {
  const rows = await db
    .select({ id: edition.id })
    .from(edition)
    .where(and(eq(edition.paperId, paperId), eq(edition.date, date)));
  return rows.length > 0;
}

/** The Paper's last published Edition before `date`, read back from storage. */
async function previousEdition(
  { db, storage, log }: DeliveryDependencies,
  paperId: string,
  date: string,
): Promise<Edition | null> {
  const [row] = await db
    .select({ path: edition.path })
    .from(edition)
    .where(and(eq(edition.paperId, paperId), lt(edition.date, date)))
    .orderBy(desc(edition.date))
    .limit(1);
  if (row === undefined) {
    return null;
  }
  const text = await storage.get(row.path);
  if (text === null) {
    log(`The previous Edition of ${paperId} is missing from ${storage.description} at ${row.path}`);
    return null;
  }
  const parsed = parseEditionBundle(JSON.parse(text));
  if (!parsed.ok) {
    log(`The previous Edition of ${paperId} at ${row.path} is unusable: ${parsed.reason}`);
    return null;
  }
  logUnknownReasons(log, parsed.unknownReasons, row.path);
  return parsed.bundle.edition;
}

/** A bundle written by a newer build can carry reasons this one does not read; they are left out (spec 008, item 6). */
function logUnknownReasons(log: (line: string) => void, kinds: string[], path: string): void {
  if (kinds.length > 0) {
    log(`Left out reasons this build does not read (${kinds.join(", ")}) in ${path}`);
  }
}

/**
 * Builds and publishes today's Edition of one Paper. When an earlier run stored the dated Edition but
 * stopped before recording it, the stored copy is the printed Edition and is published as it is.
 */
async function publish(
  dependencies: DeliveryDependencies,
  paper: StarterPaper,
  date: string,
): Promise<{ storyCount: number; publishedAt: number }> {
  const { db, storage, clock } = dependencies;
  const cutoff = clock();
  const bundle = await buildEditionBundle(db, paper, cutoff, await previousEdition(dependencies, paper.id, date));
  const builtAt = clock();
  const path = datedPath(paper.id, date);
  let json = `${JSON.stringify(bundle)}\n`;
  let printed = bundle;
  if ((await storage.put(path, json, { cacheControl: datedCacheControl, overwrite: false })) === "exists") {
    const stored = (await storage.get(path)) as string;
    const parsed = parseEditionBundle(JSON.parse(stored));
    if (!parsed.ok) {
      throw new Error(`The Edition already stored at ${path} is unusable: ${parsed.reason}`);
    }
    json = stored;
    printed = parsed.bundle;
  }
  await storage.put(latestPath(paper.id), json, { cacheControl: latestCacheControl, overwrite: true });
  const publishedAt = clock();
  await db.insert(edition).values({
    paperId: paper.id,
    date,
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
 * (decision 11). Written only when it changes, so a run with nothing new leaves the file alone.
 */
async function writeShelf(dependencies: DeliveryDependencies): Promise<"written" | "unchanged"> {
  const latest = new Map<string, EditionBundle>();
  for (const paper of dependencies.papers) {
    const bundle = await latestEdition(dependencies, paper.id);
    if (bundle !== null) {
      latest.set(paper.id, bundle);
    }
  }
  const previous = await currentShelf(dependencies);
  const json = `${JSON.stringify(printShelf(dependencies.papers, latest, previous?.shelf ?? null))}\n`;
  if (json === previous?.text) {
    return "unchanged";
  }
  await dependencies.storage.put(shelfPath, json, { cacheControl: latestCacheControl, overwrite: true });
  dependencies.note("Wrote the shelf.");
  return "written";
}

/** The date of the pool in storage as the latest, or null when there is none or it is not a pool. */
async function latestPoolDate({ storage, log }: DeliveryDependencies): Promise<string | null> {
  const text = await storage.get(latestPath(poolId));
  if (text === null) {
    return null;
  }
  const json: unknown = JSON.parse(text);
  const date = typeof json === "object" && json !== null && "date" in json ? json.date : null;
  if (typeof date !== "string") {
    log("The latest story pool has no date and is published afresh.");
    return null;
  }
  return date;
}

/**
 * Publishes today's story pool once it is due, on the Starter Papers' shared schedule, dated and as the
 * latest (spec 009, item 4). A pool already published for today is left alone.
 */
async function publishPool(dependencies: DeliveryDependencies): Promise<"published" | "unchanged" | "notDue"> {
  const schedule = dependencies.papers[0];
  const now = dependencies.clock();
  if (schedule === undefined || !isDue(schedule, now, false)) {
    return "notDue";
  }
  const date = todayFor(schedule, now);
  if ((await latestPoolDate(dependencies)) === date) {
    return "unchanged";
  }
  const pool = await buildStoryPool(dependencies.db, now, schedule.timezone);
  const path = datedPath(poolId, date);
  let json = `${JSON.stringify(pool)}\n`;
  if (
    (await dependencies.storage.put(path, json, { cacheControl: datedCacheControl, overwrite: false })) === "exists"
  ) {
    json = (await dependencies.storage.get(path)) as string;
  }
  await dependencies.storage.put(latestPath(poolId), json, { cacheControl: latestCacheControl, overwrite: true });
  dependencies.note(
    `Published the story pool for ${date}: ${pool.stories.length} stories, ${Math.round(json.length / 1024)} KB.`,
  );
  return "published";
}

/**
 * One delivery run (spec 005, item 1): publishes every Paper whose Edition is due today and not yet
 * published, then says which Papers are late: still missing after their delivery time, or published by
 * this run after it. Then it writes the shelf of Starter Papers (spec 007). Safe to run again: it builds
 * only what is missing.
 */
export async function deliver(dependencies: DeliveryDependencies): Promise<DeliveryReport> {
  const report: DeliveryReport = {
    published: [],
    failed: [],
    late: [],
    publishedLate: [],
    shelf: "unchanged",
    pool: "notDue",
  };
  for (const paper of dependencies.papers) {
    const now = dependencies.clock();
    const date = todayFor(paper, now);
    let published = await isPublished(dependencies.db, paper.id, date);
    if (isDue(paper, now, published)) {
      try {
        const { storyCount, publishedAt } = await publish(dependencies, paper, date);
        published = true;
        report.published.push({ paperId: paper.id, date, storyCount });
        dependencies.note(`Published ${paper.name} for ${date}: ${storyCount} stories.`);
        const late = minutesLate(paper, publishedAt);
        if (late > 0) {
          report.publishedLate.push({ paperId: paper.id, date, minutesLate: late });
        }
      } catch (cause) {
        dependencies.log(`Building ${paper.name} for ${date} failed`, cause);
        report.failed.push({ paperId: paper.id, date });
      }
    }
    if (isLate(paper, dependencies.clock(), published)) {
      report.late.push({ paperId: paper.id, date });
    }
  }
  try {
    report.pool = await publishPool(dependencies);
  } catch (cause) {
    dependencies.log("Publishing the story pool failed", cause);
    report.pool = "failed";
  }
  try {
    report.shelf = await writeShelf(dependencies);
  } catch (cause) {
    dependencies.log("Writing the shelf failed", cause);
    report.shelf = "failed";
  }
  return report;
}
