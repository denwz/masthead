import { useSyncExternalStore } from "react";

import type { DocumentFile } from "./DocumentFile";

/** One of the reader's own things, on the phone only. */
export type KeptStore<T> = {
  current: () => T;
  /** Makes one change at once for this run, then saves it. One the phone cannot save is undone and throws NotSaved. */
  change: (edit: (value: T) => T) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
};

export type Log = (message: string, cause?: unknown) => void;

export class NotSaved extends Error {
  override name = "NotSaved";
}

/** What is kept: its name in the log, its version, what it is before the reader made anything, and how it is checked. */
export type Kept<T> = {
  name: string;
  version: number;
  empty: T;
  parse: (json: unknown) => { ok: true; value: T } | { ok: false; reason: string };
};

export function keptStoreFrom<T extends object>(
  file: DocumentFile,
  { name, version, empty, parse }: Kept<T>,
  log: Log = (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
): KeptStore<T> {
  /** Undefined until the file has been read, found missing or put aside: only then is it safe to write. */
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const set = (next: T): void => {
    value = next;
    listeners.forEach((listener) => listener());
  };

  function parsedFrom(text: string): ReturnType<typeof parse> {
    try {
      return parse(JSON.parse(text));
    } catch (cause) {
      return { ok: false, reason: `it is not JSON: ${String(cause)}` };
    }
  }

  function read(): T | undefined {
    try {
      const text = file.readSync();
      if (text === null) {
        return empty;
      }
      const parsed = parsedFrom(text);
      if (parsed.ok) {
        return parsed.value;
      }
      log(`${name}: what the phone kept is unusable and was put aside: ${parsed.reason}`);
      file.keepAside();
      return empty;
    } catch (cause) {
      log(`${name}: what the phone kept could not be read`, cause);
      return undefined;
    }
  }

  /** The reader may have made a change in another tab of the browser: one made here must not undo it. */
  function takeOver(): void {
    if (file.otherTabs?.haveWritten() === true) {
      value = undefined;
      listeners.forEach((listener) => listener());
    }
  }
  file.otherTabs?.onWrite(takeOver);

  return {
    current: () => (value ??= read()) ?? empty,
    change: async (edit) => {
      takeOver();
      const before = (value ??= read());
      if (before === undefined) {
        throw new NotSaved(`${name}: what the phone kept could not be read, and is never written over`);
      }
      const next = edit(before);
      if (next === before) {
        return;
      }
      set(next);
      try {
        await file.write(JSON.stringify({ version, ...next }));
      } catch (cause) {
        // Undone, unless a later change has already been made on top of it.
        if (value === next) {
          set(before);
        }
        throw new NotSaved(`${name}: the change could not be saved on the phone`, { cause });
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** What is kept, followed as it changes. */
export function useKept<T>(store: KeptStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.current);
}
