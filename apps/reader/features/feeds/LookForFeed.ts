import { deviceHasNetwork, type NetworkCheck } from "../app-shell/Network";
import type { AskSiteForPaper } from "./AskFeeds";
import { askSite } from "./AskSite";
import { findFeed, type FoundFeed } from "./FindFeed";

/** Looking for a site's feed takes no longer than this, however many addresses it asks (spec 017, "Loading"). */
export const longestLookMs = 15_000;

export type LookedFor = FoundFeed | { kind: "offline" };

export type LookDependencies = {
  ask?: AskSiteForPaper;
  hasNetwork?: NetworkCheck;
  /** The sites that asked us to stop, as far as this phone knows. */
  declinedSites: () => Promise<readonly string[]>;
  /** Stops looking, when the reader cancels. */
  signal: AbortSignal;
};

/** Looks for the feed of a site the reader typed, or picked from several. */
export async function lookForFeed(
  typed: string,
  { ask = askSite, hasNetwork = deviceHasNetwork, declinedSites, signal }: LookDependencies,
): Promise<LookedFor> {
  if (!(await hasNetwork())) {
    return { kind: "offline" };
  }
  const known = await declinedSites();
  const controller = new AbortController();
  const stop = (): void => controller.abort();
  const timer = setTimeout(stop, longestLookMs);
  signal.addEventListener("abort", stop);
  if (signal.aborted) {
    stop();
  }
  const options = { timeoutMs: longestLookMs, declinedSites: known, signal: controller.signal };
  try {
    const found = await findFeed(typed, (url) => ask(url, options), Date.now());
    const isFound = found.kind === "feed" || found.kind === "several";
    return controller.signal.aborted && !isFound ? { kind: "unreachable", reason: "took too long" } : found;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}
