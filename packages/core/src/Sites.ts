/**
 * The first of these sites that an address belongs to. A site is a host, which covers those under it, or a host with
 * the start of a path, for a publisher on a shared one, such as "feeds.example.com/courier". Something that isn't an
 * address belongs to none.
 */
export function siteOf(address: string, sites: readonly string[]): string | undefined {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  const { hostname, pathname } = url;
  return sites.find((site) => {
    const slash = site.indexOf("/");
    const host = slash === -1 ? site : site.slice(0, slash);
    const path = slash === -1 ? "" : site.slice(slash);
    return `.${hostname}`.endsWith(`.${host}`) && `${pathname}/`.startsWith(`${path}/`);
  });
}
