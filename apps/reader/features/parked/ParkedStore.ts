import {
  type EditionBundle,
  linksPrintedOn,
  nothingParked,
  paperDay,
  type Parked,
  type ParkedLink,
  parkedVersion,
  parseParked,
  printParked,
} from "@slowpaper/core";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { type KeptStore, keptStoreFrom, type Log, useKept } from "../app-shell/KeptStore";
import { parkedFile } from "./ParkedFile";

/** The pages the reader parked (docs/specs/021-your-whole-morning.md, step 1). */
export type ParkedStore = KeptStore<Parked>;

export function parkedStoreFrom(file: DocumentFile, log?: Log): ParkedStore {
  const parse = (json: unknown): { ok: true; value: Parked } | { ok: false; reason: string } => {
    const parsed = parseParked(json);
    return parsed.ok ? { ok: true, value: parsed.parked } : parsed;
  };
  return keptStoreFrom(file, { name: "Parked pages", version: parkedVersion, empty: nothingParked, parse }, log);
}

export const parkedStore: ParkedStore = parkedStoreFrom(parkedFile);

/** What the reader parked, kept current. */
export function useParked(store: ParkedStore = parkedStore): Parked {
  return useKept(store);
}

/**
 * The pages for this paper. A paper that only fills in, because today's is late or the phone is offline,
 * holds what was printed in it before: what waits is for today's paper.
 */
export function parkedFor(
  parked: Parked,
  paper: Pick<EditionBundle, "date" | "printedOn">,
  fillsIn: boolean,
): ParkedLink[] {
  return linksPrintedOn(fillsIn ? parked : printParked(parked, paper), paperDay(paper));
}
