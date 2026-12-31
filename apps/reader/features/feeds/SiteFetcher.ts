import type { Fetcher } from "../edition/EditionSource";

/** Asks a site for a page or a feed, straight from the phone. */
export const siteFetcher: Fetcher = (url, init) => fetch(url, init);
