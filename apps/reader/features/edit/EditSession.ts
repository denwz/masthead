import { findStarterPaper, ownPaperFrom, ownPaperId, type Paper, type PaperEdit } from "@masthead/core";
import { useMemo } from "react";

import { type OwnPaperStore, ownPaperStore, useOwnPaper } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaper } from "../shelf/ChosenPaper";

/** The Starter Paper the editor was opened from, copied on the first edit (item 1); none once the reader has their own. */
let startedFrom: string | undefined;

export function beginEditing(from: string | undefined): void {
  startedFrom = from;
}

export function editingFrom(): string | undefined {
  return startedFrom;
}

/**
 * The Paper the editor shows: the reader's own, or before their first edit the copy it would make of the
 * Starter Paper being read. Null when there is neither.
 */
export function useEditedPaper(
  own: OwnPaperStore = ownPaperStore,
  from: string | undefined = startedFrom,
): Paper | null {
  const paper = useOwnPaper(own)?.paper ?? null;
  const draft = useMemo(() => {
    const starter = from === undefined ? null : findStarterPaper(from);
    return starter === null ? null : ownPaperFrom(starter);
  }, [from]);
  return paper ?? draft;
}

/**
 * Saves one edit at once (decision 8). The first one makes the reader's own Paper and turns to it, so the
 * paper they read from then on is the one they edit.
 */
export async function applyEdit(
  edit: PaperEdit,
  stores: { own: OwnPaperStore; chosen: ChosenPaper } = { own: ownPaperStore, chosen: chosenPaper },
  from: string | undefined = startedFrom,
): Promise<void> {
  await stores.own.edit(edit, from);
  if (stores.chosen.current()?.id !== ownPaperId) {
    await stores.chosen.choose(ownPaperId);
  }
}
