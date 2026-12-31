import type { CrosswordLetters } from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import { type CrosswordFile, crosswordFile } from "./CrosswordFile";

/** What the reader filled in, in the crossword of one date. */
export type FilledCrossword = {
  date: string;
  letters: CrosswordLetters;
  /** Whether the answers stand in the squares. The reader's own letters are kept under them. */
  showsAnswers: boolean;
};

/** Whether papers print the crossword, and the letters of the last one the reader began. */
export type KeptCrossword = { isOn: boolean; filled: FilledCrossword | null };

export type CrosswordStore = {
  current: () => KeptCrossword;
  /** Sets the switch at once for this run, then on the phone. */
  turn: (isOn: boolean) => void;
  /** Keeps the letters of this crossword, in place of those of an earlier one. */
  fill: (filled: FilledCrossword) => void;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

const atFirst: KeptCrossword = { isOn: true, filled: null };

function filledFrom(json: unknown): FilledCrossword | null {
  if (typeof json !== "object" || json === null) {
    return null;
  }
  const { date, letters, showsAnswers } = json as Record<string, unknown>;
  return typeof date === "string" &&
    typeof letters === "string" &&
    /^[A-Z ]*$/.test(letters) &&
    typeof showsAnswers === "boolean"
    ? { date, letters, showsAnswers }
    : null;
}

function keptFrom(text: string): KeptCrossword | null {
  const json: unknown = JSON.parse(text);
  if (typeof json !== "object" || json === null || !("isOn" in json) || typeof json.isOn !== "boolean") {
    return null;
  }
  return { isOn: json.isOn, filled: "filled" in json ? filledFrom(json.filled) : null };
}

export function crosswordStoreFrom(file: CrosswordFile, log: Log): CrosswordStore {
  let kept: KeptCrossword | undefined;
  let lastWrite: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function read(): KeptCrossword {
    try {
      const text = file.readSync();
      if (text === null) {
        return atFirst;
      }
      const found = keptFrom(text);
      if (found === null) {
        log("The crossword on the phone is unusable");
      }
      return found ?? atFirst;
    } catch (cause) {
      log("The crossword could not be read", cause);
      return atFirst;
    }
  }

  function set(next: KeptCrossword): void {
    kept = next;
    listeners.forEach((listener) => listener());
    // One after the other: letters typed quickly must not end up on the phone in another order.
    lastWrite = lastWrite
      .then(() => file.write(JSON.stringify(next)))
      .catch((cause: unknown) => log("The crossword could not be kept on the phone", cause));
  }

  const current = (): KeptCrossword => (kept ??= read());

  return {
    current,
    turn: (isOn) => set({ ...current(), isOn }),
    fill: (filled) => set({ ...current(), filled }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const crosswordStore: CrosswordStore = crosswordStoreFrom(crosswordFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** The switch and the reader's letters, followed as they change. */
export function useCrossword(store: CrosswordStore = crosswordStore): KeptCrossword {
  return useSyncExternalStore(store.subscribe, store.current);
}
