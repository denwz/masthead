import fixtureBundle from "@slowpaper/core/fixtures/EditionBundle.json";
import { parseEditionBundle, printShelf, type Shelf, starterPapers } from "@slowpaper/core";

import { editionsBase, type FetchedJson, fetchJson } from "../edition/EditionSource";

/** The shelf is small: past this its pages show by name, leaving the rest of the five seconds to the Edition (tenet 4). */
export const shelfFetchTimeoutMs = 2_000;

/** The shelf a development build shows without a server: the fixture's Paper, and the others by name only. */
function fixtureShelf(): Shelf {
  const parsed = parseEditionBundle(fixtureBundle);
  if (!parsed.ok) {
    throw new Error(`The fixture Edition is unusable: ${parsed.reason}`);
  }
  return printShelf(starterPapers, new Map([[parsed.bundle.paper.id, parsed.bundle]]), null);
}

/** Where the shelf comes from: papers/shelf.json under EXPO_PUBLIC_EDITIONS_URL (spec 007, item 7). */
export function shelfSource(
  base: string | null = editionsBase(),
  isDevelopment: boolean = __DEV__,
  fetchShelf: (url: string, timeoutMs: number) => Promise<FetchedJson> = (url, timeoutMs) =>
    fetchJson(url, fetch, undefined, timeoutMs),
): () => Promise<FetchedJson> {
  if (base !== null) {
    return () => fetchShelf(`${base}/papers/shelf.json`, shelfFetchTimeoutMs);
  }
  if (isDevelopment) {
    return async () => ({ kind: "fetched", json: fixtureShelf() });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}
