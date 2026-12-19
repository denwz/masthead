import { findStarterPaper, type StarterPaper } from "@masthead/core";
import { useSyncExternalStore } from "react";

import { type ChosenPaperFile, chosenPaperFile } from "./ChosenPaperFile";

/** The Paper the reader picked from the shelf (docs/specs/007-starter-papers.md, item 5). */
export type ChosenPaper = {
  /** The chosen Starter Paper; null before the reader has picked one, or when the choice is no longer printed. */
  current: () => StarterPaper | null;
  /** Remembers the choice at once for this run, then on the phone. */
  choose: (paperId: string) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

function paperIn(text: string, log: Log): StarterPaper | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    log("The chosen Paper is not JSON", cause);
    return null;
  }
  const paperId = typeof json === "object" && json !== null && "paperId" in json ? json.paperId : null;
  // A Paper that is no longer printed, such as The Masthead Daily, counts as no choice: the shelf opens.
  return typeof paperId === "string" ? findStarterPaper(paperId) : null;
}

export function chosenPaperFrom(file: ChosenPaperFile, log: Log): ChosenPaper {
  let paper: StarterPaper | null | undefined;
  const listeners = new Set<() => void>();

  function read(): StarterPaper | null {
    try {
      const text = file.readSync();
      return text === null ? null : paperIn(text, log);
    } catch (cause) {
      log("The chosen Paper could not be read", cause);
      return null;
    }
  }

  return {
    current: () => {
      if (paper === undefined) {
        paper = read();
      }
      return paper;
    },
    choose: async (paperId) => {
      const chosen = findStarterPaper(paperId);
      if (chosen === null) {
        throw new Error(`${paperId} is not a Starter Paper`);
      }
      paper = chosen;
      listeners.forEach((listener) => listener());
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
export function useChosenPaper(store: ChosenPaper = chosenPaper): StarterPaper | null {
  return useSyncExternalStore(store.subscribe, store.current);
}
