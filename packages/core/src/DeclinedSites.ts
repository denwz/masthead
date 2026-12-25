/**
 * Sites that asked us not to be read by the app: a host, which covers those under it, or a host with the start of a
 * path, for a publisher on a shared one, such as "feeds.example.com/courier". The story pool carries this list, so
 * a site leaves every reader's paper the next morning (docs/specs/017-add-your-own-sources.md, item 10).
 */
export const declinedSites: readonly string[] = [];

/** Whether the publisher of this address asked us to stop. Something that isn't an address has no publisher. */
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
