import { lastDelivery, parseStoryPool, sourceNames } from "@slowpaper/core";
import { useCallback, useEffect, useState } from "react";

import { readerClock } from "../delivery/DeliveryTime";
import { lastPrintedEdition } from "../edition/CurrentEdition";
import type { FetchedJson } from "../edition/EditionSource";
import { poolSource } from "../own/OwnEdition";
import { unnamedSource } from "./EditWords";

/** The sources a reader can add: every source the day's pool names (spec 009, decision 6). */
export type CatalogueState =
  { kind: "loading" } | { kind: "ready"; names: Record<string, string> } | { kind: "offline" } | { kind: "failed" };

let fetchedNames: Record<string, string> | null = null;

/** Every source name the app knows: its own, those of the Edition on screen, and the catalogue once it has been fetched. */
export function knownNames(): Record<string, string> {
  const shown = lastPrintedEdition();
  const ruled = shown?.paper.rules?.sources ?? [];
  return {
    ...sourceNames,
    ...shown?.sources,
    ...Object.fromEntries(ruled.map((source) => [source.sourceId, source.name])),
    ...fetchedNames,
  };
}

export function nameOf(sourceId: string, names: Record<string, string> = knownNames()): string {
  return names[sourceId] ?? unnamedSource;
}

export async function loadCatalogue(
  fetchPool: () => Promise<FetchedJson>,
  log: (message: string) => void,
): Promise<CatalogueState> {
  if (fetchedNames !== null) {
    return { kind: "ready", names: fetchedNames };
  }
  const fetched = await fetchPool();
  if (fetched.kind === "offline") {
    return { kind: "offline" };
  }
  if (fetched.kind === "failed") {
    log(`The list of sources could not be fetched: ${fetched.reason}`);
    return { kind: "failed" };
  }
  const parsed = parseStoryPool(fetched.json);
  if (!parsed.ok) {
    log(`The list of sources is unusable: ${parsed.reason}`);
    return { kind: "failed" };
  }
  fetchedNames = parsed.pool.sources;
  return { kind: "ready", names: fetchedNames };
}

/** For tests: forget the catalogue fetched in this run. */
export function forgetCatalogue(): void {
  fetchedNames = null;
}

const readerPool = poolSource();

/** The pool of the reader's last delivery: any pool names every active source. */
function livePool(): Promise<FetchedJson> {
  return readerPool(lastDelivery(readerClock(), Date.now()));
}

export function useCatalogue(fetchPool: () => Promise<FetchedJson> = livePool): {
  state: CatalogueState;
  retry: () => void;
} {
  const [state, setState] = useState<CatalogueState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    loadCatalogue(fetchPool, (message) => console.error(message)).then(
      (next) => {
        if (isCurrent) {
          setState(next);
        }
      },
      (cause: unknown) => {
        console.error("Loading the list of sources failed", cause);
        if (isCurrent) {
          setState({ kind: "failed" });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt, fetchPool]);
  return {
    state,
    retry: useCallback(() => {
      setState({ kind: "loading" });
      setAttempt((previous) => previous + 1);
    }, []),
  };
}
