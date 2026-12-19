import fixtureBundle from "@masthead/core/fixtures/EditionBundle.json";
import { parseEditionBundle, printShelf, type Shelf, starterPapers } from "@masthead/core";

import { editionsBase, type FetchedJson, fetchJson } from "../edition/EditionSource";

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
): () => Promise<FetchedJson> {
  if (base !== null) {
    return () => fetchJson(`${base}/papers/shelf.json`);
  }
  if (isDevelopment) {
    return async () => ({ kind: "fetched", json: fixtureShelf() });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}
