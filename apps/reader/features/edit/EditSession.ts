import { findStarterPaper, ownPaperFrom, ownPaperId, type Paper, type PaperEdit } from "@slowpaper/core";
import { useMemo, useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

import { type OwnPaperStore, ownPaperStore, PaperNotSaved, useOwnPaper } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaper } from "../shelf/ChosenPaper";
import { didNotFit, notSaved } from "./EditWords";

/** The Starter Paper the editor was opened from, copied on the first edit (item 1); none once the reader has their own. */
let startedFrom: string | undefined;

export function beginEditing(from: string | undefined): void {
  startedFrom = from;
  setProblem(null);
}

/** What went wrong with the last change, said on every page of the editor until the next one works. */
let problem: string | null = null;
const problemListeners = new Set<() => void>();

function setProblem(next: string | null): void {
  problem = next;
  problemListeners.forEach((listener) => listener());
  if (next !== null) {
    AccessibilityInfo.announceForAccessibility(next);
  }
}

export function useEditProblem(): string | null {
  return useSyncExternalStore(
    (listener) => {
      problemListeners.add(listener);
      return () => problemListeners.delete(listener);
    },
    () => problem,
  );
}

/** The words for a change that did not happen. */
export function problemWith(cause: unknown): string {
  return cause instanceof PaperNotSaved ? notSaved : didNotFit;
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

/** Saves one edit at once (decision 8); the first makes the reader's own Paper, a copy of the one being read. */
export async function applyEdit(
  edit: PaperEdit,
  own: OwnPaperStore = ownPaperStore,
  from: string | undefined = startedFrom,
): Promise<void> {
  await own.edit(edit, from);
}

/** Makes a change from a control, and says on the page when it did not happen. */
export function makeEdit(change: PaperEdit, own: OwnPaperStore = ownPaperStore): void {
  applyEdit(change, own).then(
    () => setProblem(null),
    (cause: unknown) => {
      console.error("The edit could not be made", cause);
      setProblem(problemWith(cause));
    },
  );
}

/**
 * When the editor closes, however it closes: a reader who has just made their own Paper turns to it, so its
 * first Edition prints with every edit of that visit. Later edits print in the next Edition.
 */
export async function finishEditing(
  stores: { own: OwnPaperStore; chosen: ChosenPaper } = { own: ownPaperStore, chosen: chosenPaper },
): Promise<void> {
  const from = startedFrom;
  startedFrom = undefined;
  setProblem(null);
  if (from !== undefined && stores.own.current() !== null && stores.chosen.current()?.id !== ownPaperId) {
    await stores.chosen.choose(ownPaperId);
  }
}
