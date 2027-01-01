import Constants from "expo-constants";

import type { AskSiteForPaper } from "./AskFeeds";
import { documentLimits, type FetchedDocument, fetchDocument } from "./FetchDocument";
import { siteFetcher } from "./SiteFetcher";

/** The app's name and version are all that a site learns about it (docs/specs/017-add-your-own-sources.md). */
const userAgent = `Slowpaper/${Constants.expoConfig?.version ?? "unknown"}`;

/** Asks a site the reader added for a page or a feed, straight from the phone. */
export const askSite: AskSiteForPaper = (url, { timeoutMs, declinedSites, signal }) =>
  fetchDocument(url, {
    limits: { ...documentLimits, timeoutMs },
    userAgent,
    declinedSites,
    signal,
    fetchImpl: siteFetcher,
  });

/**
 * Asks for the page of a story the reader opened (docs/specs/024-read-it-here.md, item 2), never of a publisher whose
 * stories open on their own site. With the reading after it, the answer is there within five seconds.
 */
export function askStoryPage(
  url: string,
  noWholeStories: readonly string[],
  signal: AbortSignal,
): Promise<FetchedDocument> {
  const limits = { ...documentLimits, timeoutMs: 4_000, keepsNoCopy: true };
  return fetchDocument(url, { limits, userAgent, declinedSites: noWholeStories, signal });
}

/** Asks for a publisher's visit counter once, a picture of one dot (docs/specs/024-read-it-here.md, item 6). */
export function askCounter(url: string): Promise<FetchedDocument> {
  const limits = { timeoutMs: 15_000, maxBytes: 10 * 1024, maxRedirects: 1, keepsNoCopy: true };
  return fetchDocument(url, { limits, userAgent, declinedSites: [] });
}

/** Asks for the start of a page the reader parked, which holds its title (docs/specs/021-your-whole-morning.md). */
export function askPageStart(url: string, declinedSites: readonly string[]): Promise<FetchedDocument> {
  const limits = { ...documentLimits, maxBytes: 1024 * 1024, cutsLarger: true, timeoutMs: 15_000 };
  return fetchDocument(url, { limits, userAgent, declinedSites, fetchImpl: siteFetcher });
}
