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

import { type OwnPaperFile, ownPaperFile } from "./OwnPaperFile";

/** The reader's own Paper (docs/specs/009-edit-your-paper.md, items 1–3). */
export type OwnPaperStore = {
  /** The reader's Paper; null before their first edit, or when the stored one could not be read. */
  current: () => OwnPaper | null;
  /**
   * Applies one edit at once for this run, then saves it on the phone (decision 8). The first edit copies
   * the Starter Paper `from` names. An edit that does not fit the Paper throws, and nothing changes; one the
   * phone cannot save is undone and throws PaperNotSaved.
   */
  edit: (edit: PaperEdit, from?: string) => Promise<OwnPaper>;
  /**
   * In the run that found the stored Paper unusable and kept it aside: the Starter Paper it was copied from,
   * when the file still names one, so that paper opens instead (spec 009, "Error"). Null otherwise.
   */
  keptAside: () => { from: string | null } | null;
  subscribe: (listener: () => void) => () => void;
};

type Log = (message: string, cause?: unknown) => void;

/** An edit the phone could not save: it is undone, and the editor says so (decision 8). */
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

export function ownPaperStoreFrom(file: OwnPaperFile, log: Log): OwnPaperStore {
  let own: OwnPaper | null | undefined;
  let aside: { from: string | null } | null = null;
  const listeners = new Set<() => void>();

  function read(): OwnPaper | null {
    let text: string | null;
    try {
      text = file.readSync();
    } catch (cause) {
      log("Your paper could not be read", cause);
      return null;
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
    log(`Your paper is unusable and was kept aside: ${parsed.reason}`);
    aside = { from: starterNamedIn(json) };
    try {
      file.keepAside();
    } catch (cause) {
      log("Your unusable paper could not be kept aside", cause);
    }
    return null;
  }

  function current(): OwnPaper | null {
    if (own === undefined) {
      own = read();
    }
    return own;
  }

  return {
    current,
    edit: async (edit, from) => {
      const base = current();
      let next: OwnPaper;
      if (base !== null) {
        next = { from: base.from, paper: editPaper(base.paper, edit) };
      } else {
        const starter = from === undefined ? null : findStarterPaper(from);
        if (starter === null) {
          throw new Error(`There is no paper to edit, and ${String(from)} is not a Starter Paper`);
        }
        next = { from: starter.id, paper: editPaper(ownPaperFrom(starter), edit) };
      }
      own = next;
      listeners.forEach((listener) => listener());
      try {
        await file.write(JSON.stringify({ version: ownPaperVersion, ...next }));
      } catch (cause) {
        log("Your paper could not be saved on the phone", cause);
        // Undone, unless a later edit has already been made on top of it.
        if (own === next) {
          own = base;
          listeners.forEach((listener) => listener());
        }
        throw new PaperNotSaved(cause);
      }
      return next;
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
