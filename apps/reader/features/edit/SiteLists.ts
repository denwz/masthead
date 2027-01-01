import { isDeclined, type SiteLists } from "@slowpaper/core";
import { useEffect, useState } from "react";

import { type SavedEditionStore, siteListsStore } from "../edition/SavedEdition";
import { fetchAndKeep, type FetchedLists, type FetchLists, keptLists, siteListsSource } from "../edition/SiteListsFile";
import { ownPaperStore } from "../own/OwnPaperStore";
import { sitesThatDeclined } from "./Catalogue";

/** The sites we suggest per country, as the country pages show them (docs/specs/022-news-from-your-country.md). */
export type SiteListsState =
  { kind: "loading" } | { kind: "ready"; countries: SiteLists["countries"] } | { kind: "offline" } | { kind: "failed" };

export type SiteListsDependencies = {
  fetchLists: FetchLists;
  store: SavedEditionStore;
  /** With a Paper of their own the kept lists are at most a paper old; without one nothing renews them. */
  hasOwnPaper: () => boolean;
  declined: () => Promise<readonly string[]>;
  note: (message: string, cause?: unknown) => void;
};

/** The lists for the country pages, without the sites that have asked us to stop since. */
export async function loadSiteLists(dependencies: SiteListsDependencies): Promise<SiteListsState> {
  const { fetchLists, store, hasOwnPaper, declined, note } = dependencies;
  const kept = await keptLists(store, note);
  const found: FetchedLists =
    kept !== null && hasOwnPaper() ? { kind: "ready", lists: kept } : await fetchAndKeep(fetchLists, store, note);
  const lists = found.kind === "ready" ? found.lists : kept;
  if (lists === null) {
    return { kind: found.kind === "offline" ? "offline" : "failed" };
  }
  const gone = await declined();
  return {
    kind: "ready",
    countries: Object.fromEntries(
      Object.entries(lists.countries).map(([code, sites]) => [code, sites.filter(({ url }) => !isDeclined(url, gone))]),
    ),
  };
}

const live: SiteListsDependencies = {
  fetchLists: siteListsSource(),
  store: siteListsStore(),
  hasOwnPaper: () => ownPaperStore.current() !== null,
  declined: sitesThatDeclined,
  note: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
};

export function useSiteLists(dependencies: SiteListsDependencies = live): { state: SiteListsState; retry: () => void } {
  const [state, setState] = useState<SiteListsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    loadSiteLists(dependencies).then(
      (next) => {
        if (isCurrent) {
          setState(next);
        }
      },
      (cause: unknown) => {
        console.error("Loading the lists of suggested sites failed", cause);
        if (isCurrent) {
          setState({ kind: "failed" });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt, dependencies]);
  const retry = (): void => {
    setState({ kind: "loading" });
    setAttempt((previous) => previous + 1);
  };
  return { state, retry };
}
