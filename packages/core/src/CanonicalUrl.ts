const trackingParameter = /^(utm_.+|fbclid|gclid|mc_.+)$/i;

/** No page has a longer address: browsers and servers stop at about this length. */
export const longestAddress = 2_048;

/**
 * The address a story is known by, without what only counts clicks, so that two feeds that link to one page
 * give the same one. Null when the link is not a web page, or longer than any address.
 */
export function canonicalUrl(link: string, feedUrl: string): string | null {
  const address = link.trim();
  if (address.length > longestAddress) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(address, feedUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  const parameters = [...url.searchParams];
  const kept = parameters.filter(([name]) => !trackingParameter.test(name));
  if (kept.length < parameters.length) {
    url.search = new URLSearchParams(kept).toString();
  }
  url.hash = "";
  return url.toString();
}
