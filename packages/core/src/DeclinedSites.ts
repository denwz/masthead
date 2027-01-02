/**
 * Sites that asked us not to be read by the app: a host, which covers those under it, or a host with the start of a
 * path, for a publisher on a shared one, such as "feeds.example.com/courier". The story pool carries this list, so
 * a site leaves every reader's paper the next morning (docs/specs/017-add-your-own-sources.md, item 10).
 */
export const declinedSites: readonly string[] = [];

/**
 * Publishers whose headlines the paper prints, and whose stories open on their own site: the app doesn't ask for the
 * page (docs/specs/024-read-it-here.md, item 4). Written like the list above. The story pool and every Edition carry
 * it, so a change reaches every reader's next paper without a new version of the app.
 */
export const noWholeStories: readonly string[] = [
  ...declinedSites,
  "bianet.org",
  "evrensel.net",
  "propublica.org",
  "thecityreporter.nyc",
  "theconversation.com",
  "voiceofsandiego.org",
  "vtdigger.org",
];

/**
 * Sites in a reader's paper, from our lists or typed in, whose pictures it leaves out, because their terms rule them out
 * or the publisher asked (docs/specs/022-news-from-your-country.md, item 6): the address of the feed, written like the
 * lists above. The story pool carries it, and the phone drops the pictures as the feed comes in.
 */
export const sitesWithoutPictures: readonly string[] = ["propublica.org", "thecityreporter.nyc", "voiceofsandiego.org"];

/** Whether this address is on one of the lists above. Something that isn't an address has no publisher. */
export function isDeclined(address: string, sites: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  const { hostname, pathname } = url;
  return sites.some((site) => {
    const slash = site.indexOf("/");
    const host = slash === -1 ? site : site.slice(0, slash);
    const path = slash === -1 ? "" : site.slice(slash);
    return `.${hostname}`.endsWith(`.${host}`) && `${pathname}/`.startsWith(`${path}/`);
  });
}
