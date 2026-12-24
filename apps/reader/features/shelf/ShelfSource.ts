import { editionsBase, type FetchedJson, fetchJson } from "../edition/EditionSource";

/** The published shelf: papers/shelf.json under EXPO_PUBLIC_EDITIONS_URL (spec 007, item 7). */
export async function fetchPublishedShelf(base: string | null = editionsBase()): Promise<FetchedJson> {
  return base === null
    ? { kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" }
    : fetchJson(`${base}/papers/shelf.json`);
}
