import type { BackPagePiece, PrintedFacts } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import type { DocumentFile } from "../app-shell/DocumentFile";
import type { Log } from "../app-shell/KeptStore";
import { backPageFile } from "./BackPageFile";

/** What the reader filled in, in the game of one date: one character for each square, a space where there is none. */
export type FilledGame = {
  date: string;
  letters: string;
  /** Whether the answers stand in the squares. The reader's own letters are kept under them. */
  showsAnswers: boolean;
};

export type Game = Exclude<BackPagePiece, "wordSearch" | "didYouKnow">;

/** The words that the reader found in the word search with these letters: a paper printed again has another. */
export type FoundWords = {
  letters: string;
  words: readonly string[];
  /** Whether all words are marked in the squares. The ones the reader found are kept. */
  showsAnswers: boolean;
};

/** The fact that a paper has: the last one printed in each Paper, by the Paper's id. */
type FactOfPaper = { date: string; factId: string };

/** Which pieces papers print, the last game of each kind that the reader began, and which facts were printed. */
export type KeptBackPage = {
  prints: Record<BackPagePiece, boolean>;
  filled: Record<Game, FilledGame | null>;
  facts: PrintedFacts;
  factOfPaper: Record<string, FactOfPaper>;
  /** By the Paper's id, because every paper has a word search of its own. */
  foundInPaper: Record<string, FoundWords>;
};

export type BackPageStore = {
  current: () => KeptBackPage;
  /** Takes a piece out of every paper or puts it back, at once for this run, then on the phone. */
  turn: (piece: BackPagePiece, isOn: boolean) => void;
  /** Keeps what was filled in in this game, in place of an earlier one of its kind. */
  fill: (game: Game, filled: FilledGame) => void;
  /** Keeps which fact this paper has, so that it stays when it's opened again and the next papers bring others. */
  keepFact: (paperId: string, fact: FactOfPaper) => void;
  /** Keeps what was found in the word search of this paper, in place of its last one. */
  keepFound: (paperId: string, found: FoundWords) => void;
  subscribe: (listener: () => void) => () => void;
};

const atFirst: KeptBackPage = {
  prints: { crossword: true, sudoku: true, codeword: false, wordSearch: false, didYouKnow: true },
  filled: { crossword: null, sudoku: null, codeword: null },
  facts: {},
  factOfPaper: {},
  foundInPaper: {},
};

/** What can stand in the squares of each game. */
const usable: Record<Game, RegExp> = { crossword: /^[A-Z ]*$/, sudoku: /^[1-9 ]*$/, codeword: /^[A-Z ]*$/ };

function isRecord(json: unknown): json is Record<string, unknown> {
  return typeof json === "object" && json !== null;
}

function filledFrom(json: unknown, game: Game): FilledGame | null {
  const filled = isRecord(json) ? json[game] : null;
  if (!isRecord(filled)) {
    return null;
  }
  const { date, letters, showsAnswers } = filled;
  return typeof date === "string" &&
    typeof letters === "string" &&
    usable[game].test(letters) &&
    typeof showsAnswers === "boolean"
    ? { date, letters, showsAnswers }
    : null;
}

function factsFrom(json: unknown): PrintedFacts {
  return isRecord(json)
    ? Object.fromEntries(
        Object.entries(json).filter((entry): entry is [string, string] => /^\d{4}-\d\d-\d\d$/.test(String(entry[1]))),
      )
    : {};
}

function factOfPaperFrom(json: unknown): Record<string, FactOfPaper> {
  const kept: Record<string, FactOfPaper> = {};
  for (const [paperId, fact] of Object.entries(isRecord(json) ? json : {})) {
    if (isRecord(fact) && typeof fact.date === "string" && typeof fact.factId === "string") {
      kept[paperId] = { date: fact.date, factId: fact.factId };
    }
  }
  return kept;
}

function foundInPaperFrom(json: unknown): Record<string, FoundWords> {
  const kept: Record<string, FoundWords> = {};
  for (const [paperId, found] of Object.entries(isRecord(json) ? json : {})) {
    if (isRecord(found) && typeof found.letters === "string" && Array.isArray(found.words)) {
      const words = found.words.filter((word) => typeof word === "string");
      kept[paperId] = { letters: found.letters, words, showsAnswers: found.showsAnswers === true };
    }
  }
  return kept;
}

function jsonFrom(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Null when the text holds no back page at all. */
function keptFrom(text: string): KeptBackPage | null {
  const json = jsonFrom(text);
  if (!isRecord(json) || !isRecord(json.prints)) {
    return null;
  }
  const { prints } = json;
  // A file from before a piece came with the app doesn't name it: then it is as it is at first.
  const pieces = Object.entries(atFirst.prints).map(([piece, isOnAtFirst]) => {
    const isOn = prints[piece];
    return [piece, typeof isOn === "boolean" ? isOn : isOnAtFirst];
  });
  return {
    prints: Object.fromEntries(pieces) as KeptBackPage["prints"],
    filled: {
      crossword: filledFrom(json.filled, "crossword"),
      sudoku: filledFrom(json.filled, "sudoku"),
      codeword: filledFrom(json.filled, "codeword"),
    },
    facts: factsFrom(json.facts),
    factOfPaper: factOfPaperFrom(json.factOfPaper),
    foundInPaper: foundInPaperFrom(json.foundInPaper),
  };
}

export function backPageStoreFrom(file: DocumentFile, log: Log): BackPageStore {
  /** Undefined until the file has been read, found missing or put aside: only then is it safe to write. */
  let kept: KeptBackPage | undefined;
  /** What the reader does while the file can't be read: it lasts for this run, and is never written over the file. */
  let unsaved = atFirst;
  const listeners = new Set<() => void>();
  const tell = (): void => listeners.forEach((listener) => listener());

  function read(): KeptBackPage | undefined {
    try {
      const text = file.readSync();
      if (text === null) {
        return atFirst;
      }
      const found = keptFrom(text);
      if (found === null) {
        log("The back page on the phone is unusable and was put aside");
        file.keepAside();
      }
      return found ?? atFirst;
    } catch (cause) {
      log("The back page could not be read", cause);
      return undefined;
    }
  }

  /** The reader may have filled in a square in another tab of the browser: what is done here must not undo it. */
  function takeOver(): void {
    if (file.otherTabs?.haveWritten() === true) {
      kept = undefined;
      tell();
    }
  }
  file.otherTabs?.onWrite(takeOver);

  /** At once for this run, then on the phone. */
  function change(edit: (page: KeptBackPage) => KeptBackPage): void {
    takeOver();
    kept ??= read();
    if (kept === undefined) {
      unsaved = edit(unsaved);
      tell();
      return;
    }
    kept = edit(kept);
    tell();
    file
      .write(JSON.stringify(kept))
      .catch((cause: unknown) => log("The back page could not be kept on the phone", cause));
  }

  return {
    current: () => (kept ??= read()) ?? unsaved,
    turn: (piece, isOn) => change((page) => ({ ...page, prints: { ...page.prints, [piece]: isOn } })),
    fill: (game, filled) => change((page) => ({ ...page, filled: { ...page.filled, [game]: filled } })),
    keepFact: (paperId, fact) =>
      change((page) => ({
        ...page,
        facts: { ...page.facts, [fact.factId]: fact.date },
        factOfPaper: { ...page.factOfPaper, [paperId]: fact },
      })),
    keepFound: (paperId, found) =>
      change((page) => ({ ...page, foundInPaper: { ...page.foundInPaper, [paperId]: found } })),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const backPageStore: BackPageStore = backPageStoreFrom(backPageFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** What papers print on the back page and the reader's letters, followed as they change. */
export function useBackPage(store: BackPageStore = backPageStore): KeptBackPage {
  return useSyncExternalStore(store.subscribe, store.current);
}
