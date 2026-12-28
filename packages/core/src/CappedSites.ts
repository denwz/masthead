import { siteOf } from "./Sites.ts";

/**
 * Publishers whose stories stay at two in a Section, also from a feed the reader added
 * (docs/specs/017-add-your-own-sources.md, item 4). Hosts only.
 */
const cappedSites = ["theconversation.com"];

/** The capped publisher a story opens at. Reading an address is slow on a phone, so only a likely one is read. */
export function cappedSiteOf(canonicalUrl: string): string | undefined {
  return cappedSites.some((site) => canonicalUrl.includes(site)) ? siteOf(canonicalUrl, cappedSites) : undefined;
}
