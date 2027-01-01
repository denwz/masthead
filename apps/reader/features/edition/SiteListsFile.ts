import { parseSiteLists, type PublishedSiteLists, siteListsPath } from "@slowpaper/core";

import { editionsBase, type FetchedJson, fetchJson } from "./EditionSource";
import { type SavedEditionStore, siteListsStore } from "./SavedEdition";

type Note = (message: string, cause?: unknown) => void;
export type FetchLists = () => Promise<FetchedJson>;

/** Where the lists are published: one file for every country, so our server can't see which one a reader picks. */
export function siteListsSource(base: string | null = editionsBase(), isDevelopment: boolean = __DEV__): FetchLists {
  if (base !== null) {
    return () => fetchJson(`${base}/${siteListsPath}`);
  }
  // __DEV__ is written out so that a release build leaves the fixture out of its bundle.
  if (__DEV__ && isDevelopment) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
    const { fixtureSiteLists } = require("./EditionFixture") as typeof import("./EditionFixture");
    return async () => ({ kind: "fetched", json: fixtureSiteLists });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}

/** The lists kept on the phone; ones that can't be read count as none, and are fetched again. */
export async function keptLists(store: SavedEditionStore, note: Note): Promise<PublishedSiteLists | null> {
  try {
    const text = await store.read();
    if (text === null) {
      return null;
    }
    const parsed = parseSiteLists(JSON.parse(text));
    if (!parsed.ok) {
      throw new Error(parsed.reason);
    }
    return parsed.lists;
  } catch (cause) {
    note("The lists of suggested sites could not be read, and are fetched again", cause);
    return null;
  }
}

export type FetchedLists = { kind: "ready"; lists: PublishedSiteLists } | { kind: "offline" } | { kind: "failed" };

/** The published lists, kept for the next time. */
export async function fetchAndKeep(
  fetchLists: FetchLists,
  store: SavedEditionStore,
  note: Note,
): Promise<FetchedLists> {
  const fetched = await fetchLists();
  if (fetched.kind === "offline") {
    return { kind: "offline" };
  }
  if (fetched.kind === "failed") {
    note(`The lists of suggested sites could not be fetched: ${fetched.reason}`);
    return { kind: "failed" };
  }
  const parsed = parseSiteLists(fetched.json);
  if (!parsed.ok) {
    note(`The lists of suggested sites are unusable: ${parsed.reason}`);
    return { kind: "failed" };
  }
  try {
    await store.write(JSON.stringify(parsed.lists));
  } catch (cause) {
    note("The lists of suggested sites could not be kept", cause);
  }
  return { kind: "ready", lists: parsed.lists };
}

/**
 * Fetches the lists when the pool a paper was printed from names others than the phone has (item 8). Every phone with
 * a Paper of its own does, whatever is in it, so the request says nothing about the reader.
 */
export async function renewSiteLists(
  published: string | null,
  {
    fetchLists = siteListsSource(),
    store = siteListsStore(),
    note,
  }: { fetchLists?: FetchLists; store?: SavedEditionStore; note: Note },
): Promise<void> {
  if (published !== null && (await keptLists(store, note))?.name !== published) {
    await fetchAndKeep(fetchLists, store, note);
  }
}
