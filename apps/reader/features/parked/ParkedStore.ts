import {
  linksPrintedOn,
  nothingParked,
  type Parked,
  type ParkedLink,
  parkedVersion,
  parseParked,
  printParked,
} from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { parkedFile } from "./ParkedFile";

/** The pages the reader parked, on the phone only (docs/specs/021-your-whole-morning.md, step 1). */
export type ParkedStore = {
  current: () => Parked;
  /** Makes one change at once for this run, then saves it. One the phone cannot save is undone and throws ParkedNotSaved. */
  change: (edit: (parked: Parked) => Parked) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

export class ParkedNotSaved extends Error {
  override name = "ParkedNotSaved";
}

export function parkedStoreFrom(file: DocumentFile, log: Log): ParkedStore {
  /** Undefined until the file has been read, found missing or put aside: only then is it safe to write. */
  let parked: Parked | undefined;
  const listeners = new Set<() => void>();
  const set = (next: Parked): void => {
    parked = next;
    listeners.forEach((listener) => listener());
  };

  function parsedFrom(text: string): ReturnType<typeof parseParked> {
    try {
      return parseParked(JSON.parse(text));
    } catch (cause) {
      return { ok: false, reason: `it is not JSON: ${String(cause)}` };
    }
  }

  function read(): Parked | undefined {
    try {
      const text = file.readSync();
      if (text === null) {
        return nothingParked;
      }
      const parsed = parsedFrom(text);
      if (parsed.ok) {
        return parsed.parked;
      }
      log(`The parked pages are unusable and were kept aside: ${parsed.reason}`);
      file.keepAside();
      return nothingParked;
    } catch (cause) {
      log("The parked pages could not be read", cause);
      return undefined;
    }
  }

  /** Another tab may have parked, printed or taken out a page: a change here must not undo that. */
  function takeOver(): void {
    if (file.otherTabs?.haveWritten() === true) {
      parked = undefined;
      listeners.forEach((listener) => listener());
    }
  }
  file.otherTabs?.onWrite(takeOver);

  return {
    current: () => (parked ??= read()) ?? nothingParked,
    change: async (edit) => {
      takeOver();
      const before = (parked ??= read());
      if (before === undefined) {
        throw new ParkedNotSaved("The stored pages could not be read, and are never written over");
      }
      const next = edit(before);
      if (next === before) {
        return;
      }
      set(next);
      try {
        await file.write(JSON.stringify({ version: parkedVersion, ...next }));
      } catch (cause) {
        // Undone, unless a later change has already been made on top of it.
        if (parked === next) {
          set(before);
        }
        throw new ParkedNotSaved("The parked pages could not be saved on the phone", { cause });
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const parkedStore: ParkedStore = parkedStoreFrom(parkedFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** What the reader parked, kept current. */
export function useParked(store: ParkedStore = parkedStore): Parked {
  return useSyncExternalStore(store.subscribe, store.current);
}

/**
 * The pages for the paper of this date. A paper that only fills in, because today's is late or the phone is offline,
 * holds what was printed in it before: what waits is for today's paper.
 */
export function parkedFor(parked: Parked, date: string, fillsIn: boolean): ParkedLink[] {
  return linksPrintedOn(fillsIn ? parked : printParked(parked, date), date);
}
