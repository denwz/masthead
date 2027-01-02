import { useSyncExternalStore } from "react";

import { readTextFile, readTextFileNow } from "../app-shell/TextFile";

/** A year or more of one piece of the back page, in a file beside the code (docs/specs/023-the-back-page.md). */
export type Stock<T> = {
  /** Null until it has been read, and when it can't be: then the paper prints without the piece. */
  current: () => T | null;
  subscribe: (listener: () => void) => () => void;
};

type StockFile = { now: () => string | null; later: () => Promise<string> };

/** Read once, when the end of the paper first comes near. */
export function stockFrom<T>(name: string, file: StockFile, parse: (text: string) => T): Stock<T> {
  let stock: T | null = null;
  let isBegun = false;
  const listeners = new Set<() => void>();
  const failed = (cause: unknown): void => console.error(`${name} could not be read`, cause);

  async function readLater(): Promise<void> {
    try {
      stock = parse(await file.later());
      listeners.forEach((listener) => listener());
    } catch (cause) {
      failed(cause);
    }
  }

  function begin(): void {
    isBegun = true;
    try {
      const text = file.now();
      if (text !== null) {
        stock = parse(text);
        return;
      }
    } catch (cause) {
      failed(cause);
    }
    void readLater();
  }

  return {
    current: () => {
      if (!isBegun) {
        begin();
      }
      return stock;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function stockIn<T>(name: string, file: number, parse: (text: string) => T): Stock<T> {
  return stockFrom(name, { now: () => readTextFileNow(file), later: () => readTextFile(file) }, parse);
}

export function useStock<T>({ subscribe, current }: Stock<T>): T | null {
  return useSyncExternalStore(subscribe, current);
}
