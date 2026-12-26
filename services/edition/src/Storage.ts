import { poolPaperId } from "@slowpaper/core";

/** Where published Editions are kept and served from (spec 005, item 3). */
export type EditionStorage = {
  /** Names the store in logs, without secrets. */
  description: string;
  /**
   * Writes an object. Without `overwrite`, an object already there is left as it is and "exists" comes
   * back, so a printed Edition is never replaced.
   */
  put: (
    path: string,
    body: string,
    options: { cacheControl: string; overwrite: boolean },
  ) => Promise<"written" | "exists">;
  /** The object's text, or null when there is none. */
  get: (path: string) => Promise<string | null>;
  /** The names of the objects in a folder, those in folders within it left out. */
  list: (folder: string) => Promise<string[]>;
  /** Deletes objects; a path with no object is passed over. */
  remove: (paths: readonly string[]) => Promise<void>;
};

/**
 * A dated or hourly Edition only changes when a source is withdrawn from it (spec 015). Caches keep it for a day, so
 * none still holds a withdrawn story after the week we promise publishers.
 */
export const datedCacheControl = "public, max-age=86400";

/** The newest Edition is replaced each day, so it is cached for a minute. */
export const latestCacheControl = "public, max-age=60";

/** Full texts can be withdrawn, so caches keep them for an hour only. */
export const textsCacheControl = "public, max-age=3600";

export function editionsFolder(paperId: string): string {
  return `papers/${paperId}/editions`;
}

export function datedPath(paperId: string, date: string): string {
  return `${editionsFolder(paperId)}/${date}.json`;
}

export function hoursFolder(paperId: string): string {
  return `papers/${paperId}/hours`;
}

/** An hourly Edition, or the hour's story pool: the UTC hour of the run (docs/specs/010-your-morning.md, item 1). */
export function hourPath(paperId: string, hour: string): string {
  return `${hoursFolder(paperId)}/${hour}Z.json`;
}

/** Every file of full texts is in this one folder, so that a run can find them all, whatever became of its Edition. */
export const textsFolder = "papers/full-texts";

/** The full texts that belong to an hourly Edition or pool (docs/specs/014-full-stories.md, item 5). */
export function hourTextsPath(paperId: string, hour: string): string {
  return `${textsFolder}/${hour}Z-${paperId}.json`;
}

/** Whose full texts a file in that folder holds, and for which hour. */
export function textsNamed(name: string): { hour: string; paperId: string } | null {
  const [, hour, paperId] = /^(\d{4}-\d{2}-\d{2}T\d{2})Z-(.+)\.json$/.exec(name) ?? [];
  return hour === undefined || paperId === undefined ? null : { hour, paperId };
}

/** The sources whose full texts are published, so that a run notices when one is withdrawn. */
export const fullTextSourcesPath = "papers/full-text-sources.json";

/** The withdrawn sources whose stories are out of every published file (spec 015, item 5). */
export const withdrawnSourcesPath = "papers/withdrawn-sources.json";

/** The shelf of Starter Papers the app opens on (spec 007, item 3). */
export const shelfPath = "papers/shelf.json";

export function latestPath(paperId: string): string {
  return `papers/${paperId}/latest.json`;
}

/** The day's story pool the phone prints the reader's own Paper from (spec 009, item 4). */
export const poolId = poolPaperId;
