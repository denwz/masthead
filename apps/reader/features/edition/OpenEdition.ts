import {
  type DeliveryClock,
  type EditionBundle,
  forReader,
  itemsOf,
  lastDelivery,
  parseEditionBundle,
  printedNow,
  retime,
  standsIn,
} from "@slowpaper/core";

import { keepReplaced } from "./EarlierEditions";
import type { FetchedJson } from "./EditionSource";
import type { SavedEditionStore } from "./SavedEdition";

/**
 * The line above an Edition, when it needs one: the reader is offline with today's paper or an older one,
 * or online with an older one because today's is running late.
 */
export type EditionNotice = null | "offline" | "offlineOlder" | "late";

/** What the Edition screen shows. A quiet day is a ready Edition with no stories. */
export type EditionState =
  | { kind: "loading" }
  | { kind: "ready"; bundle: EditionBundle; notice: EditionNotice }
  /** Nothing saved, and the server's answer for this delivery was not an Edition. */
  | { kind: "error"; delivery: number }
  /** Nothing saved, and no network for the paper of this delivery. */
  | { kind: "notArrived"; delivery: number };

export type EditionDependencies = {
  store: SavedEditionStore;
  /** The Editions the saved one replaced (spec 015, item 1). */
  earlierStore: SavedEditionStore;
  /** The reader's Edition for a delivery (docs/specs/010-your-morning.md, item 4). */
  fetchEdition: (delivery: number) => Promise<FetchedJson>;
  /** The reader's own Paper from the newest stories, whatever the time (spec 021, step 3). A ready-made Paper has none. */
  fetchNow?: () => Promise<FetchedJson>;
  now: number;
  /** The reader's delivery time and the phone's timezone, which date and time every Edition (items 5 to 7). */
  clock: DeliveryClock;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** An expected condition worth recording, such as being offline. */
  note: (message: string, cause?: unknown) => void;
  /** The full texts of the saved Edition's stories, and where today's come from (spec 014, item 5). */
  textsStore: SavedEditionStore;
  fetchTexts: (textsPath: string) => Promise<FetchedJson>;
  /** Keeps one image in the device's disk cache for offline reading; false when it could not. */
  prefetch: (url: string) => Promise<boolean>;
};

export type OpenedEdition = {
  state: EditionState;
  /** The saved Edition shown without waiting; fetch the next one for the following open. */
  refreshAfter: EditionBundle | null;
};

function isCurrent(bundle: EditionBundle, now: number): boolean {
  return now < bundle.edition.nextDelivery;
}

/** Whether the reader's next paper has come since this one was printed, at their delivery time where they are now. */
export function isOutOfDate(bundle: EditionBundle, { now, clock }: EditionDependencies): boolean {
  return !isCurrent(retime(bundle, clock), now);
}

/**
 * Whether a fetched Edition may take the saved one's place: only the paper of a later day, from a later build.
 * After a new delivery time or a trip the server's hour for today is another one, and today's paper stays as
 * it is (items 6 and 7); a cache may also still serve an older Edition.
 */
function isLaterPaper(fetched: EditionBundle, saved: EditionBundle): boolean {
  return fetched.date > saved.date && fetched.edition.cutoff > saved.edition.cutoff;
}

/**
 * The saved Edition as the reader reads it now, read again before another takes its place: they can have printed one
 * while that was on its way (spec 021, step 3). Its date stays, and the next one comes at the reader's
 * delivery time where the phone is now (items 6 and 7).
 */
async function readSaved(dependencies: EditionDependencies): Promise<EditionBundle | null> {
  const saved = await readSavedAsPrinted(dependencies);
  return saved === null ? null : retime(saved, dependencies.clock);
}

async function readSavedAsPrinted({ store, log }: EditionDependencies): Promise<EditionBundle | null> {
  let text: string | null;
  try {
    text = await store.read();
  } catch (cause) {
    log("The saved Edition could not be read", cause);
    return null;
  }
  if (text === null) {
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The saved Edition is not JSON", cause);
    return null;
  }
  const parsed = parseEditionBundle(json);
  if (!parsed.ok) {
    log(`The saved Edition is unusable: ${parsed.reason}`);
    return null;
  }
  return parsed.bundle;
}

/** Saves an Edition in the place of the one it replaces, which is kept among the earlier ones. False when it can't. */
async function save(
  { store, earlierStore, log, note }: EditionDependencies,
  bundle: EditionBundle,
  replaced: EditionBundle | null,
): Promise<boolean> {
  if (replaced !== null) {
    await keepReplaced(earlierStore, replaced, note);
  }
  try {
    await store.write(JSON.stringify(bundle));
    return true;
  } catch (cause) {
    log("Today's Edition could not be saved for offline reading", cause);
    return false;
  }
}

type FetchedBundle = { kind: "bundle"; bundle: EditionBundle } | { kind: "offline" } | { kind: "unusable" };

/** Today's Edition, "offline", or that it cannot be used. */
async function fetchBundle(dependencies: EditionDependencies): Promise<FetchedBundle> {
  const delivery = lastDelivery(dependencies.clock, dependencies.now);
  const fetched = checkedBundle(await dependencies.fetchEdition(delivery), dependencies);
  return fetched.kind === "bundle"
    ? { ...fetched, bundle: forReader(fetched.bundle, dependencies.clock, delivery) }
    : fetched;
}

function checkedBundle(fetched: FetchedJson, dependencies: EditionDependencies): FetchedBundle {
  if (fetched.kind === "offline") {
    dependencies.note("Today's Edition could not be fetched: offline", fetched.cause);
    return { kind: "offline" };
  }
  if (fetched.kind === "failed") {
    dependencies.log(`Today's Edition could not be fetched: ${fetched.reason}`);
    return { kind: "unusable" };
  }
  const parsed = parseEditionBundle(fetched.json);
  if (!parsed.ok) {
    dependencies.log(`Today's Edition is unusable: ${parsed.reason}`);
    return { kind: "unusable" };
  }
  if (parsed.unknownReasons.length > 0) {
    dependencies.note(`Today's Edition has reasons this app leaves out: ${parsed.unknownReasons.join(", ")}`);
  }
  return { kind: "bundle", bundle: parsed.bundle };
}

/**
 * Opens the paper. A saved Edition that is still today's shows at once. Otherwise today's is fetched, and
 * saved for offline; if that fails, a saved Edition is shown instead of an error whenever there is one.
 * An Edition past its next delivery, shown while online, is marked late: today's has not been published.
 */
export async function openEdition(dependencies: EditionDependencies): Promise<OpenedEdition> {
  const { now } = dependencies;
  const saved = await readSaved(dependencies);
  if (saved !== null && isCurrent(saved, now)) {
    return { state: { kind: "ready", bundle: saved, notice: null }, refreshAfter: saved };
  }
  const fetched = await fetchBundle(dependencies);
  if (fetched.kind === "bundle") {
    const kept = await readSaved(dependencies);
    const shown = kept === null || isLaterPaper(fetched.bundle, kept) ? fetched.bundle : kept;
    if (shown !== kept) {
      await save(dependencies, shown, kept);
    }
    return {
      state: { kind: "ready", bundle: shown, notice: isCurrent(shown, now) ? null : "late" },
      refreshAfter: null,
    };
  }
  if (saved === null) {
    const kind = fetched.kind === "offline" ? "notArrived" : "error";
    return { state: { kind, delivery: lastDelivery(dependencies.clock, now) }, refreshAfter: null };
  }
  const notice = fetched.kind === "offline" ? "offlineOlder" : "late";
  return { state: { kind: "ready", bundle: saved, notice }, refreshAfter: null };
}

/**
 * Behind a saved Edition shown at once: fetches the server's Edition and saves it when it is a later paper,
 * for the next open, so the Edition on screen never changes under the reader. One that stands in for a paper that
 * is gone is not saved: the reader has theirs. Says whether the reader turned out to be offline, so the screen can
 * say so above the saved Edition.
 */
export async function refreshSaved(
  dependencies: EditionDependencies,
  shown: EditionBundle,
): Promise<{ network: "online" | "offline"; saved: EditionBundle | null }> {
  const fetched = await fetchBundle(dependencies);
  const isStandIn = (bundle: EditionBundle): boolean =>
    standsIn(bundle.edition.cutoff, lastDelivery(dependencies.clock, dependencies.now));
  const kept = (await readSaved(dependencies)) ?? shown;
  if (fetched.kind === "bundle" && !isStandIn(fetched.bundle) && isLaterPaper(fetched.bundle, kept)) {
    await save(dependencies, fetched.bundle, kept);
    return { network: "online", saved: fetched.bundle };
  }
  return { network: fetched.kind === "offline" ? "offline" : "online", saved: null };
}

/** What came of "Print a paper now". "nothingNew" leaves the paper as it is. */
export type PrintedNow =
  { outcome: "printed"; bundle: EditionBundle } | { outcome: "nothingNew" | "offline" | "failed" };

/**
 * Prints the reader's own Paper from the newest stories, and saves it in the place of the one they have
 * (docs/specs/021-your-whole-morning.md, step 3). Without a story that came since, or a parked page that waits, there
 * is nothing to print.
 */
export async function printPaperNow(
  dependencies: EditionDependencies,
  shown: EditionBundle,
  hasParked: boolean,
): Promise<PrintedNow> {
  const { clock, now, fetchNow } = dependencies;
  if (fetchNow === undefined) {
    throw new Error("Only the reader's own Paper is printed on the phone");
  }
  const fetched = checkedBundle(await fetchNow(), dependencies);
  if (fetched.kind !== "bundle") {
    return { outcome: fetched.kind === "offline" ? "offline" : "failed" };
  }
  const { edition } = fetched.bundle;
  const since = shown.edition.cutoff;
  const hasNews = itemsOf(edition).some(({ article }) => article.firstSeenAt > since);
  if (edition.cutoff <= since || !(hasNews || hasParked)) {
    return { outcome: "nothingNew" };
  }
  const printed = printedNow(fetched.bundle, clock, { now, last: shown.date });
  return (await save(dependencies, printed, shown)) ? { outcome: "printed", bundle: printed } : { outcome: "failed" };
}

export type Download =
  /** The saved Edition is today's; nothing was fetched. */
  | { outcome: "current" }
  /** A newer Edition was fetched and saved. */
  | { outcome: "saved"; bundle: EditionBundle }
  /** The server has nothing newer than the saved Edition: today's may be late. */
  | { outcome: "unchanged" }
  | { outcome: "offline" }
  | { outcome: "failed" };

/**
 * The background download (spec 005, item 5): after the delivery time, fetches today's Edition and saves
 * it for the next open, so the reader waits for nothing. It never changes what is on screen.
 */
export async function downloadEdition(dependencies: EditionDependencies): Promise<Download> {
  const saved = await readSaved(dependencies);
  if (saved !== null && isCurrent(saved, dependencies.now)) {
    return { outcome: "current" };
  }
  const fetched = await fetchBundle(dependencies);
  if (fetched.kind === "offline") {
    return { outcome: "offline" };
  }
  if (fetched.kind === "unusable") {
    return { outcome: "failed" };
  }
  const kept = await readSaved(dependencies);
  if (kept !== null && !isLaterPaper(fetched.bundle, kept)) {
    return { outcome: "unchanged" };
  }
  await save(dependencies, fetched.bundle, kept);
  return { outcome: "saved", bundle: fetched.bundle };
}
