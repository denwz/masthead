import { siteOf } from "./Sites.ts";

/**
 * Sites that asked us not to be read by the app, written as `siteOf` reads them. The story pool carries this list, so
 * a site leaves every reader's paper the next morning (docs/specs/017-add-your-own-sources.md, item 10).
 */
export const declinedSites: readonly string[] = [];

/** Whether the publisher of this address asked us to stop. */
export function isDeclined(address: string, sites: readonly string[]): boolean {
  return siteOf(address, sites) !== undefined;
}
