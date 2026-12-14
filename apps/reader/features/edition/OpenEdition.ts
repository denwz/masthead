import { type EditionBundle, parseEditionBundle } from "@masthead/core";

import type { FetchedEdition } from "./EditionSource";
import type { SavedEditionStore } from "./SavedEdition";

/** What the Edition screen shows. A quiet day is a ready Edition with no stories. */
export type EditionState =
  | { kind: "loading" }
  | { kind: "ready"; bundle: EditionBundle; offline: null | "current" | "older" }
  /** Nothing saved, and the server's answer was not an Edition. */
  | { kind: "error" }
  /** Nothing saved, and no network. */
  | { kind: "notArrived" };

export type EditionDependencies = {
  store: SavedEditionStore;
  fetchEdition: () => Promise<FetchedEdition>;
  now: number;
  /** A fault: something that should have worked did not. */
  log: (message: string, cause?: unknown) => void;
  /** An expected condition worth recording, such as being offline. */
  note: (message: string, cause?: unknown) => void;
};

export type OpenedEdition = {
  state: EditionState;
  /** The saved Edition shown without waiting; fetch the next one for the following open. */
  refreshAfter: EditionBundle | null;
};

function isCurrent(bundle: EditionBundle, now: number): boolean {
  return now < bundle.edition.nextDelivery;
}

async function readSaved({ store, log }: EditionDependencies): Promise<EditionBundle | null> {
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

async function save({ store, log }: EditionDependencies, bundle: EditionBundle): Promise<void> {
  try {
    await store.write(JSON.stringify(bundle));
  } catch (cause) {
    log("Today's Edition could not be saved for offline reading", cause);
  }
}

/** Fetches and checks today's Edition: the bundle, "offline", or the reason it cannot be used. */
async function fetchBundle(
  dependencies: EditionDependencies,
): Promise<{ kind: "bundle"; bundle: EditionBundle } | { kind: "offline" } | { kind: "unusable" }> {
  const fetched = await dependencies.fetchEdition();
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
  return { kind: "bundle", bundle: parsed.bundle };
}

/**
 * Opens the paper. A saved Edition that is still today's shows at once. Otherwise today's is fetched, and
 * saved for offline; if that fails, a saved Edition is shown instead of an error whenever there is one.
 */
export async function openEdition(dependencies: EditionDependencies): Promise<OpenedEdition> {
  const saved = await readSaved(dependencies);
  if (saved !== null && isCurrent(saved, dependencies.now)) {
    return { state: { kind: "ready", bundle: saved, offline: null }, refreshAfter: saved };
  }
  const fetched = await fetchBundle(dependencies);
  if (fetched.kind === "bundle") {
    await save(dependencies, fetched.bundle);
    return { state: { kind: "ready", bundle: fetched.bundle, offline: null }, refreshAfter: null };
  }
  if (saved === null) {
    return { state: { kind: fetched.kind === "offline" ? "notArrived" : "error" }, refreshAfter: null };
  }
  const offline = fetched.kind === "offline" ? "older" : null;
  return { state: { kind: "ready", bundle: saved, offline }, refreshAfter: null };
}

/**
 * Behind a saved Edition shown at once: fetches the server's Edition and saves it when it is a different
 * build, for the next open, so the Edition on screen never changes under the reader. Says whether the
 * reader turned out to be offline, so the screen can say so above the saved Edition.
 */
export async function refreshSaved(
  dependencies: EditionDependencies,
  shown: EditionBundle,
): Promise<"online" | "offline"> {
  const fetched = await fetchBundle(dependencies);
  if (fetched.kind === "bundle" && fetched.bundle.edition.cutoff !== shown.edition.cutoff) {
    await save(dependencies, fetched.bundle);
  }
  return fetched.kind === "offline" ? "offline" : "online";
}
