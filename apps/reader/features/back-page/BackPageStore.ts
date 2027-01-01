import type { BackPagePiece, PrintedFacts } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { type BackPageFile, backPageFile } from "./BackPageFile";

/** What the reader filled in, in the game of one date: one character for each square, a space where there is none. */
export type FilledGame = {
  date: string;
  letters: string;
  /** Whether the answers stand in the squares. The reader's own letters are kept under them. */
  showsAnswers: boolean;
};

export type Game = Exclude<BackPagePiece, "didYouKnow">;

/** Which pieces papers print, the last game of each kind that the reader began, and which facts were printed. */
export type KeptBackPage = {
  prints: Record<BackPagePiece, boolean>;
  filled: Record<Game, FilledGame | null>;
  facts: PrintedFacts;
};

export type BackPageStore = {
  current: () => KeptBackPage;
  /** Takes a piece out of every paper or puts it back, at once for this run, then on the phone. */
  turn: (piece: BackPagePiece, isOn: boolean) => void;
  /** Keeps what was filled in in this game, in place of an earlier one of its kind. */
  fill: (game: Game, filled: FilledGame) => void;
  /** Keeps that the paper of this date printed this fact, so that the next papers bring others. */
  keepFact: (id: string, date: string) => void;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

const atFirst: KeptBackPage = {
  prints: { crossword: true, sudoku: true, didYouKnow: true },
  filled: { crossword: null, sudoku: null },
  facts: {},
};

/** What can stand in the squares of each game. */
const usable: Record<Game, RegExp> = { crossword: /^[A-Z ]*$/, sudoku: /^[1-9 ]*$/ };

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

function keptFrom(text: string): KeptBackPage | null {
  const json: unknown = JSON.parse(text);
  if (!isRecord(json) || !isRecord(json.prints)) {
    return null;
  }
  // A piece that came with a later version of the app is printed until the reader takes it out.
  const { crossword, sudoku, didYouKnow } = json.prints;
  return {
    prints: { crossword: crossword !== false, sudoku: sudoku !== false, didYouKnow: didYouKnow !== false },
    filled: { crossword: filledFrom(json.filled, "crossword"), sudoku: filledFrom(json.filled, "sudoku") },
    facts: factsFrom(json.facts),
  };
}

export function backPageStoreFrom(file: BackPageFile, log: Log): BackPageStore {
  let kept: KeptBackPage | undefined;
  let lastWrite: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function read(): KeptBackPage {
    try {
      const text = file.readSync();
      if (text === null) {
        return atFirst;
      }
      const found = keptFrom(text);
      if (found === null) {
        log("The back page on the phone is unusable");
      }
      return found ?? atFirst;
    } catch (cause) {
      log("The back page could not be read", cause);
      return atFirst;
    }
  }

  function set(next: KeptBackPage): void {
    kept = next;
    listeners.forEach((listener) => listener());
    // One after the other: letters typed quickly must not end up on the phone in another order.
    lastWrite = lastWrite
      .then(() => file.write(JSON.stringify(next)))
      .catch((cause: unknown) => log("The back page could not be kept on the phone", cause));
  }

  const current = (): KeptBackPage => (kept ??= read());

  return {
    current,
    turn: (piece, isOn) => set({ ...current(), prints: { ...current().prints, [piece]: isOn } }),
    fill: (game, filled) => set({ ...current(), filled: { ...current().filled, [game]: filled } }),
    keepFact: (id, date) => set({ ...current(), facts: { ...current().facts, [id]: date } }),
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
