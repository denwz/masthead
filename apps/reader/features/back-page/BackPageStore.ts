import type { CrosswordLetters } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { type BackPageFile, backPageFile } from "./BackPageFile";

/** What the reader filled in, in the crossword of one date. */
export type FilledCrossword = {
  date: string;
  letters: CrosswordLetters;
  /** Whether the answers stand in the squares. The reader's own letters are kept under them. */
  showsAnswers: boolean;
};

/** What the back page can print (docs/specs/023-the-back-page.md). */
export type BackPagePiece = "crossword" | "didYouKnow";

/** Which pieces papers print, and the letters of the last crossword the reader began. */
export type KeptBackPage = { prints: Record<BackPagePiece, boolean>; filled: FilledCrossword | null };

export type BackPageStore = {
  current: () => KeptBackPage;
  /** Takes a piece out of every paper or puts it back, at once for this run, then on the phone. */
  turn: (piece: BackPagePiece, isOn: boolean) => void;
  /** Keeps the letters of this crossword, in place of those of an earlier one. */
  fill: (filled: FilledCrossword) => void;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

const atFirst: KeptBackPage = { prints: { crossword: true, didYouKnow: true }, filled: null };

function isRecord(json: unknown): json is Record<string, unknown> {
  return typeof json === "object" && json !== null;
}

function filledFrom(json: unknown): FilledCrossword | null {
  if (!isRecord(json)) {
    return null;
  }
  const { date, letters, showsAnswers } = json;
  return typeof date === "string" &&
    typeof letters === "string" &&
    /^[A-Z ]*$/.test(letters) &&
    typeof showsAnswers === "boolean"
    ? { date, letters, showsAnswers }
    : null;
}

function keptFrom(text: string): KeptBackPage | null {
  const json: unknown = JSON.parse(text);
  if (!isRecord(json) || !isRecord(json.prints)) {
    return null;
  }
  // A piece that came with a later version of the app is printed until the reader takes it out.
  const { crossword, didYouKnow } = json.prints;
  return {
    prints: { crossword: crossword !== false, didYouKnow: didYouKnow !== false },
    filled: filledFrom(json.filled),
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
    fill: (filled) => set({ ...current(), filled }),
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
