import { type SiteLists, siteListsVersion } from "@slowpaper/core";

/**
 * The news sites we suggest per country (docs/specs/022-news-from-your-country.md, items 2, 9 and 11). Every site needs
 * Deniz's yes before it stands here: the next hourly run publishes the list.
 */
export const suggestedSites: SiteLists = { version: siteListsVersion, countries: {} };
