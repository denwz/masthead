import { editionWithout, parseEditionBundle, parseStoryPool, poolWithout } from "@slowpaper/core";
import { type Database, edition, source } from "@slowpaper/db";
import { inArray } from "drizzle-orm";

import {
  datedCacheControl,
  editionsFolder,
  type EditionStorage,
  hoursFolder,
  latestCacheControl,
  latestPath,
  poolId,
  withdrawnSourcesPath,
} from "./Storage.ts";

/** Published files read and rewritten at the same time: a week of every Paper is several hundred. */
const filesAtOnce = 10;

/** The file without the sources' stories, or null when this build can't read it and so can't clean it. */
function cleaned(paperId: string, text: string, withdrawn: ReadonlySet<string>): unknown {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (paperId === poolId) {
    const parsed = parseStoryPool(json);
    return parsed.ok ? poolWithout(parsed.pool, withdrawn) : null;
  }
  const parsed = parseEditionBundle(json);
  return parsed.ok ? editionWithout(parsed.bundle, withdrawn) : null;
}

/** The withdrawn sources whose stories are out of every published file. */
async function recordedSources(storage: EditionStorage): Promise<string[]> {
  const text = await storage.get(withdrawnSourcesPath);
  return text === null ? [] : (JSON.parse(text) as string[]);
}

/**
 * Records that the sources' stories are out of every published file, the shelf included, so call it last: a run that
 * stops halfway leaves the work for the next. The record follows the list, so a source that is allowed again and then
 * withdrawn once more is taken out again.
 */
export async function recordWithdrawnSources(storage: EditionStorage, sourceIds: readonly string[]): Promise<void> {
  if (JSON.stringify(await recordedSources(storage)) !== JSON.stringify(sourceIds)) {
    await storage.put(withdrawnSourcesPath, JSON.stringify(sourceIds), {
      cacheControl: latestCacheControl,
      overwrite: true,
    });
  }
}

/**
 * Takes the stories of withdrawn sources not yet recorded as done out of every published Edition and pool
 * (docs/specs/015-a-fuller-paper.md, item 5). The files stay, so a reader's paper still arrives and later ones don't
 * repeat it; a file that can't be read is deleted if it names the source. Gives how many files that changed, or null
 * when there was no source to withdraw.
 */
export async function withdrawSources(
  { db, storage }: { db: Database; storage: EditionStorage },
  sourceIds: readonly string[],
): Promise<number | null> {
  const done = new Set(await recordedSources(storage));
  const pending = sourceIds.filter((id) => !done.has(id));
  if (pending.length === 0) {
    return null;
  }
  const stored = await db.select({ id: source.id }).from(source).where(inArray(source.id, pending));
  if (stored.length > 0) {
    throw new Error(`The ingest pass has not deleted ${stored.map((row) => row.id).join(", ")} yet`);
  }
  const withdrawn = new Set(pending);
  let changed = 0;
  const clean = async (paperId: string, path: string, cacheControl: string): Promise<void> => {
    const text = await storage.get(path);
    if (text === null || !pending.some((id) => text.includes(JSON.stringify(id)))) {
      return;
    }
    changed += 1;
    const without = cleaned(paperId, text, withdrawn);
    if (without === null) {
      await storage.remove([path]);
    } else {
      await storage.put(path, `${JSON.stringify(without)}\n`, { cacheControl, overwrite: true });
    }
  };
  for (const { paperId } of await db.selectDistinct({ paperId: edition.paperId }).from(edition)) {
    const paths: string[] = [];
    for (const folder of [hoursFolder(paperId), editionsFolder(paperId)]) {
      paths.push(...(await storage.list(folder)).map((name) => `${folder}/${name}`));
    }
    for (let first = 0; first < paths.length; first += filesAtOnce) {
      await Promise.all(paths.slice(first, first + filesAtOnce).map((path) => clean(paperId, path, datedCacheControl)));
    }
    await clean(paperId, latestPath(paperId), latestCacheControl);
  }
  return changed;
}
