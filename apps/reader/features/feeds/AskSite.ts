import Constants from "expo-constants";

import type { AskSiteForPaper } from "./AskFeeds";
import { documentLimits, fetchDocument } from "./FetchDocument";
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
