import { deliveredDate, type DeliveryClock, type EditionBundle, parseEditionBundle } from "@slowpaper/core";

import { chosenPaper } from "../shelf/ChosenPaper";
import { rememberSavedTexts } from "./FullTexts";
import { savedEditionStore, savedTextsStore } from "./SavedEdition";

let shown: EditionBundle | null = null;

/** Keeps the Edition on screen in memory, so a story opens from it on its first frame (spec 006, item 5). */
export function rememberEdition(bundle: EditionBundle): void {
  shown = bundle;
}

/** The Edition on screen, if the chosen Paper's Edition has been printed in this run of the app. */
export function shownEdition(): EditionBundle | null {
  return shown !== null && shown.paper.id === chosenPaper.current()?.id ? shown : null;
}

/** The date of the last delivery the Edition on screen is for: the next one comes after it. */
export function shownDeliveredDate(clock: DeliveryClock): string | null {
  const edition = shownEdition();
  return edition === null ? null : deliveredDate(edition, clock);
}

/** The last Edition printed in this run, whichever Paper it is: the editor names sources from it. */
export function lastPrintedEdition(): EditionBundle | null {
  return shown;
}

/**
 * The chosen Paper's saved Edition, for a story opened before the Edition was printed; null when none parses. Its
 * full texts are in memory by then, so the story opens whole.
 */
export async function savedEdition(): Promise<EditionBundle | null> {
  const paper = chosenPaper.current();
  if (paper === null) {
    return null;
  }
  const [json] = await Promise.all([savedEditionStore(paper.id).read(), rememberSavedTexts(savedTextsStore(paper.id))]);
  if (json === null) {
    return null;
  }
  const parsed = parseEditionBundle(JSON.parse(json));
  return parsed.ok ? parsed.bundle : null;
}
