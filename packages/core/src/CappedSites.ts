/**
 * Publishers with a limit on what the reader's own feeds bring, by their host (docs/specs/017-add-your-own-sources.md,
 * item 4): such a feed never fills an empty place, and shares its two places in a Section with the publisher's others. A site of theirs that we suggest also keeps its whole summary (SuggestedSites.ts).
 */
const cappedSites = ["bianet.org", "evrensel.net", "theconversation.com"];

/**
 * The capped publisher whose site a story opens at. Every story is asked while the paper prints, and reading an
 * address as a URL is slow on a phone, so its host is cut out of it. A canonical address always has one.
 */
export function cappedSiteOf(canonicalUrl: string): string | undefined {
  const host = canonicalUrl.split("/", 3)[2];
  return cappedSites.find((site) => `.${host}`.endsWith(`.${site}`));
}
