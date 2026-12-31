import { parseYourDay, type YourDay, yourDayOff, yourDayVersion } from "@slowpaper/core";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { type KeptStore, keptStoreFrom, type Log } from "../app-shell/KeptStore";
import { yourDayFile } from "./YourDayFile";

/** Whether the paper prints the reader's appointments, and which calendars are left out. No appointment is kept. */
export type YourDayStore = KeptStore<YourDay>;

export function yourDayStoreFrom(file: DocumentFile, log?: Log): YourDayStore {
  const parse = (json: unknown): { ok: true; value: YourDay } | { ok: false; reason: string } => {
    const parsed = parseYourDay(json);
    return parsed.ok ? { ok: true, value: parsed.yourDay } : parsed;
  };
  return keptStoreFrom(file, { name: "Your day", version: yourDayVersion, empty: yourDayOff, parse }, log);
}

export const yourDayStore: YourDayStore = yourDayStoreFrom(yourDayFile);
