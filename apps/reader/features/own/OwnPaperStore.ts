import {
  editPaper,
  findStarterPaper,
  type OwnPaper,
  ownPaperFrom,
  ownPaperVersion,
  type PaperEdit,
  parseOwnPaper,
} from "@slowpaper/core";
import { useSyncExternalStore } from "react";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { ownPaperFile } from "./OwnPaperFile";

/** The reader's own Paper (docs/specs/009-edit-your-paper.md, items 1–3). */
export type OwnPaperStore = {
  /** The reader's Paper; null for a reader without one, or when the stored one could not be read. */
  current: () => OwnPaper | null;
  /**
   * Applies one edit at once for this run, then saves it on the phone (decision 8). The first edit copies
   * the Starter Paper `from` names. An edit that does not fit the Paper throws, and nothing changes; one the
   * phone cannot save is undone and throws PaperNotSaved.
   */
  edit: (edit: PaperEdit, from?: string) => Promise<OwnPaper>;
  /** Keeps a new reader's first Paper (spec 021, step 6). It throws when there is one already, or as an edit does. */
  start: (own: OwnPaper) => Promise<void>;
  /**
   * In the run that found the stored Paper unusable and kept it aside: the Starter Paper it was copied from,
   * when the file still names one, so that paper opens instead (spec 009, "Error"). Null otherwise.
   */
  keptAside: () => { from: string | null } | null;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

/**
 * An edit the phone could not save, or only by writing over a stored Paper it could not read: it is undone, and
 * the editor says so (decision 8).
 */
export class PaperNotSaved extends Error {
  readonly reason: unknown;

  constructor(reason: unknown) {
    super("Your paper could not be saved on the phone");
    this.name = "PaperNotSaved";
    this.reason = reason;
  }
}

/** The Starter Paper an unusable stored Paper names as the one it was copied from, if it still does. */
function starterNamedIn(json: unknown): string | null {
  const from = typeof json === "object" && json !== null && "from" in json ? json.from : null;
  return typeof from === "string" && findStarterPaper(from) !== null ? from : null;
}

export function ownPaperStoreFrom(file: DocumentFile, log: Log): OwnPaperStore {
  /** Undefined until the stored Paper has been read, found missing or put aside: only then is it safe to write. */
  let own: OwnPaper | null | undefined;
  let aside: { from: string | null } | null = null;
  /** A stored Paper is still in its place, unread or unusable. Asked for again, it is tried again. */
  let isLeftInPlace = false;
  const listeners = new Set<() => void>();
  const notify = (): void => listeners.forEach((listener) => listener());

  function read(): OwnPaper | null | undefined {
    const logOnce: Log = isLeftInPlace ? () => undefined : log;
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      logOnce("Your paper could not be read", cause);
      return undefined;
    }
    if (text === null) {
      return null;
    }
    let json: unknown;
    let parsed: ReturnType<typeof parseOwnPaper>;
    try {
      json = JSON.parse(text);
      parsed = parseOwnPaper(json);
    } catch (cause) {
      parsed = { ok: false, reason: `it is not JSON: ${String(cause)}` };
    }
    if (parsed.ok) {
      return parsed.own;
    }
    logOnce(`Your paper is unusable and was kept aside: ${parsed.reason}`);
    aside = { from: starterNamedIn(json) };
    try {
      file.keepAside();
    } catch (cause) {
      logOnce("Your unusable paper could not be kept aside", cause);
      return undefined;
    }
    return null;
  }

  function current(): OwnPaper | null {
    if (own === undefined) {
      own = read();
      isLeftInPlace = own === undefined;
    }
    return own ?? null;
  }

  /** The reader may have edited their paper in another tab: an edit here goes on from there. */
  function takeOver(): void {
    if (file.otherTabs?.haveWritten() === true) {
      own = undefined;
      notify();
    }
  }
  file.otherTabs?.onWrite(takeOver);

  function couldNotSave(cause: unknown): PaperNotSaved {
    log("Your paper could not be saved on the phone", cause);
    return new PaperNotSaved(cause);
  }

  /** Puts what comes of the Paper as it stands in its place for this run, then on the phone. */
  async function replace(change: (base: OwnPaper | null) => OwnPaper): Promise<OwnPaper> {
    takeOver();
    const wasLeftInPlace = isLeftInPlace;
    const base = current();
    if (wasLeftInPlace || isLeftInPlace) {
      if (!isLeftInPlace) {
        // It can be read by now, but this edit was made without it on screen: show it first.
        notify();
      }
      throw couldNotSave("The stored paper could not be read, and is never written over");
    }
    const next = change(base);
    own = next;
    notify();
    try {
      await file.write(JSON.stringify({ version: ownPaperVersion, ...next }));
    } catch (cause) {
      // Undone, unless a later edit has already been made on top of it.
      if (own === next) {
        own = base;
        notify();
      }
      throw couldNotSave(cause);
    }
    return next;
  }

  return {
    current,
    edit: (edit, from) =>
      replace((base) => {
        if (base !== null) {
          return { from: base.from, paper: editPaper(base.paper, edit) };
        }
        const starter = from === undefined ? null : findStarterPaper(from);
        if (starter === null) {
          throw new Error(`There is no paper to edit, and ${String(from)} is not a Starter Paper`);
        }
        return { from: starter.id, paper: editPaper(ownPaperFrom(starter), edit) };
      }),
    start: async (first) => {
      await replace((base) => {
        if (base !== null) {
          throw new Error("The reader has a paper of their own already");
        }
        return first;
      });
    },
    keptAside: () => {
      current();
      return aside;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const ownPaperStore: OwnPaperStore = ownPaperStoreFrom(ownPaperFile, (message, cause) =>
  console.error(message, ...(cause === undefined ? [] : [cause])),
);

/** The reader's own Paper, kept current as they edit it. */
export function useOwnPaper(store: OwnPaperStore = ownPaperStore): OwnPaper | null {
  return useSyncExternalStore(store.subscribe, store.current);
}
