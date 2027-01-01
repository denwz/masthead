import { findStarterPaper, ownPaperId } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { type OwnPaperStore, ownPaperStore } from "../own/OwnPaperStore";
import { type ChosenPaperFile, chosenPaperFile } from "./ChosenPaperFile";

/** The Paper being read: a Starter Paper, or the reader's own (spec 009). */
export type ReadPaper = { id: string; name: string };

/** The Paper the reader picked from the shelf (docs/specs/007-starter-papers.md, item 5). */
export type ChosenPaper = {
  /**
   * The chosen Paper, or the reader's own when no choice is known; null for a new reader, or when the choice is no
   * longer printed or is their own Paper and it could not be read.
   */
  current: () => ReadPaper | null;
  /** Remembers the choice at once for this run, then on the phone. */
  choose: (paperId: string) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

function paperNamed(paperId: string, own: OwnPaperStore): ReadPaper | null {
  if (paperId === ownPaperId) {
    const paper = own.current()?.paper;
    return paper === undefined ? null : { id: paper.id, name: paper.name };
  }
  return starterNamed(paperId);
}

function starterNamed(paperId: string): ReadPaper | null {
  const starter = findStarterPaper(paperId);
  return starter === null ? null : { id: starter.id, name: starter.name };
}

function storedPaperId(text: string, log: Log): string | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The chosen Paper is not JSON", cause);
    return null;
  }
  const paperId = typeof json === "object" && json !== null && "paperId" in json ? json.paperId : null;
  return typeof paperId === "string" ? paperId : null;
}

export function chosenPaperFrom(file: ChosenPaperFile, log: Log, own: OwnPaperStore = ownPaperStore): ChosenPaper {
  let paper: ReadPaper | null | undefined;
  const listeners = new Set<() => void>();
  const notify = (): void => listeners.forEach((listener) => listener());

  // Renaming the reader's own Paper renames the Paper being read.
  own.subscribe(() => {
    if (paper?.id === ownPaperId) {
      paper = paperNamed(ownPaperId, own);
      notify();
    }
  });

  function remember(paperId: string): void {
    file.write(JSON.stringify({ paperId })).catch((cause: unknown) => {
      log("The chosen Paper could not be remembered on the phone", cause);
    });
  }

  function read(): ReadPaper | null {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("The chosen Paper could not be read", cause);
      return paperNamed(ownPaperId, own);
    }
    const paperId = (text === null ? null : storedPaperId(text, log)) ?? ownPaperId;
    // A Paper that is no longer printed, such as The Masthead Daily, counts as no choice.
    const chosen = paperNamed(paperId, own) ?? paperNamed(ownPaperId, own);
    const from = paperId === ownPaperId ? (own.keptAside()?.from ?? null) : null;
    if (chosen !== null || from === null) {
      return chosen;
    }
    // The reader's own Paper was unusable and kept aside: the Starter Paper it came from opens instead.
    remember(from);
    return starterNamed(from);
  }

  return {
    current: () => {
      if (paper === undefined) {
        paper = read();
      }
      return paper;
    },
    choose: async (paperId) => {
      const chosen = paperNamed(paperId, own);
      if (chosen === null) {
        throw new Error(`${paperId} is not a Starter Paper, nor the reader's own`);
      }
      paper = chosen;
      notify();
      try {
        await file.write(JSON.stringify({ paperId }));
      } catch (cause) {
        log("The chosen Paper could not be remembered on the phone", cause);
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const chosenPaper: ChosenPaper = chosenPaperFrom(chosenPaperFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** The chosen Paper, kept current when the reader picks another. */
export function useChosenPaper(store: ChosenPaper = chosenPaper): ReadPaper | null {
  return useSyncExternalStore(store.subscribe, store.current);
}
