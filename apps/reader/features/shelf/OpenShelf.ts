import {
  type EditionBundle,
  editionDate,
  parseShelf,
  type Shelf,
  type ShelfFrontPage,
  shelfFrontPage,
  type StarterPaper,
} from "@slowpaper/core";

import type { NetworkCheck } from "../app-shell/Network";
import type { FetchedJson } from "../edition/EditionSource";
import { type EditionDependencies, openEdition } from "../edition/OpenEdition";

/** Past this, Papers that have not arrived show by name, leaving the rest of the five seconds to the Edition (tenet 4). */
export const shelfTimeoutMs = 2_000;

export type ShelfDependencies = {
  /** What a tap on the Paper opens its Edition with. */
  editionOf: (paperId: string) => EditionDependencies;
  /** The Edition under the shelf, which going back returns to; null on a first launch. */
  shown: () => EditionBundle | null;
  /** The published shelf, asked only for the last front page of a quiet Paper. */
  fetchShelf: () => Promise<FetchedJson>;
  /** The reader's latest delivery: a shelf opened before it shows an earlier day's papers. */
  delivery: () => number;
  hasNetwork: NetworkCheck;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** An expected condition worth recording, such as being offline. */
  note: (message: string, cause?: unknown) => void;
};

/** Every Paper's front page for the shelf, or null for none; offline when that kept today's from arriving. */
export type OpenedShelf = { frontPages: ReadonlyMap<string, ShelfFrontPage | null>; offline: boolean };

type OpenedPage = { frontPage: ShelfFrontPage | null; offline: boolean };

async function publishedShelf({ fetchShelf, log, note }: ShelfDependencies): Promise<Shelf | null> {
  const fetched = await fetchShelf();
  if (fetched.kind === "offline") {
    note("The shelf could not be fetched: offline", fetched.cause);
    return null;
  }
  if (fetched.kind === "failed") {
    log(`The shelf could not be fetched: ${fetched.reason}`);
    return null;
  }
  const parsed = parseShelf(fetched.json);
  if (!parsed.ok) {
    log(`The shelf is unusable: ${parsed.reason}`);
    return null;
  }
  return parsed.shelf;
}

/**
 * A quiet Paper's last front page with stories (spec 007, decision 11). The published shelf follows the newest
 * hour, so its page counts only when it is from a day before the quiet Edition.
 */
function lastFrontPage(shelf: Shelf | null, quiet: EditionBundle): ShelfFrontPage | null {
  const page = shelf?.entries.find((entry) => entry.paperId === quiet.paper.id)?.frontPage ?? null;
  if (page === null || page.cutoff === null) {
    return null;
  }
  const date = editionDate(page.cutoff, quiet.paper.timezone);
  return date < quiet.date ? { ...page, date } : null;
}

/**
 * The front pages of the Editions a tap would open (docs/specs/010-your-morning.md, "The shelf"), found and saved
 * as the tap finds and saves them. The Paper being read keeps the Edition under the shelf.
 */
export async function openShelf(
  papers: readonly StarterPaper[],
  dependencies: ShelfDependencies,
  shown: EditionBundle | null,
): Promise<OpenedShelf> {
  let published: Promise<Shelf | null> | undefined;

  async function frontPageOf(bundle: EditionBundle): Promise<ShelfFrontPage | null> {
    const frontPage = shelfFrontPage(bundle);
    if (frontPage !== null) {
      return frontPage;
    }
    published ??= publishedShelf(dependencies);
    return lastFrontPage(await published, bundle);
  }

  async function open(paperId: string): Promise<OpenedPage> {
    if (shown?.paper.id === paperId) {
      return { frontPage: await frontPageOf(shown), offline: false };
    }
    const { state } = await openEdition(dependencies.editionOf(paperId));
    return state.kind === "ready"
      ? { frontPage: await frontPageOf(state.bundle), offline: state.notice === "offlineOlder" }
      : { frontPage: null, offline: state.kind === "notArrived" };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeUp = new Promise<OpenedPage>((resolve) => {
    timer = setTimeout(() => resolve({ frontPage: null, offline: false }), shelfTimeoutMs);
  });
  try {
    const pages = await Promise.all(papers.map((paper) => Promise.race([open(paper.id), timeUp])));
    return {
      frontPages: new Map(papers.map((paper, index) => [paper.id, pages[index]?.frontPage ?? null])),
      offline: pages.some((page) => page.offline) && !(await dependencies.hasNetwork()),
    };
  } finally {
    clearTimeout(timer);
  }
}
