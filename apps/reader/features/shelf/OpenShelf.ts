import {
  type EditionBundle,
  parseEditionBundle,
  parseShelf,
  type ShelfFrontPage,
  shelfFrontPage,
  type StarterPaper,
} from "@slowpaper/core";

import type { FetchedJson } from "../edition/EditionSource";
import type { SavedEditionStore } from "../edition/SavedEdition";

export type ShelfDependencies = {
  fetchShelf: () => Promise<FetchedJson>;
  /** Each Paper's saved Edition, whose front page stands in when the shelf cannot be fetched. */
  storeFor: (paperId: string) => SavedEditionStore;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** An expected condition worth recording, such as being offline. */
  note: (message: string, cause?: unknown) => void;
};

/** Every Paper's front page for the shelf, or null for none; offline when that was why the shelf failed. */
export type OpenedShelf = { frontPages: ReadonlyMap<string, ShelfFrontPage | null>; offline: boolean };

async function savedFrontPage(paperId: string, { storeFor, log }: ShelfDependencies): Promise<ShelfFrontPage | null> {
  let bundle: EditionBundle | null = null;
  try {
    const text = await storeFor(paperId).read();
    const parsed = text === null ? null : parseEditionBundle(JSON.parse(text));
    bundle = parsed?.ok ? parsed.bundle : null;
  } catch (cause) {
    log(`The saved Edition of ${paperId} could not be read for the shelf`, cause);
  }
  return bundle === null ? null : shelfFrontPage(bundle);
}

async function fetchFrontPages(
  dependencies: ShelfDependencies,
): Promise<{ kind: "shelf"; frontPages: Map<string, ShelfFrontPage | null> } | { kind: "offline" | "failed" }> {
  const fetched = await dependencies.fetchShelf();
  if (fetched.kind === "offline") {
    dependencies.note("The shelf could not be fetched: offline", fetched.cause);
    return { kind: "offline" };
  }
  if (fetched.kind === "failed") {
    dependencies.log(`The shelf could not be fetched: ${fetched.reason}`);
    return { kind: "failed" };
  }
  const parsed = parseShelf(fetched.json);
  if (!parsed.ok) {
    dependencies.log(`The shelf is unusable: ${parsed.reason}`);
    return { kind: "failed" };
  }
  return { kind: "shelf", frontPages: new Map(parsed.shelf.entries.map((entry) => [entry.paperId, entry.frontPage])) };
}

/**
 * Today's front page of every Starter Paper (spec 007, item 4). Where the shelf has none for a Paper, or the
 * shelf cannot be fetched, the Paper's saved Edition stands in, and without one the page shows its description.
 */
export async function openShelf(
  papers: readonly StarterPaper[],
  dependencies: ShelfDependencies,
): Promise<OpenedShelf> {
  const fetched = await fetchFrontPages(dependencies);
  const fromShelf = fetched.kind === "shelf" ? fetched.frontPages : new Map<string, ShelfFrontPage | null>();
  const frontPages = new Map<string, ShelfFrontPage | null>();
  for (const paper of papers) {
    frontPages.set(paper.id, fromShelf.get(paper.id) ?? (await savedFrontPage(paper.id, dependencies)));
  }
  return { frontPages, offline: fetched.kind === "offline" };
}
