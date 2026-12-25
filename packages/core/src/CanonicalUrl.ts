const trackingParameter = /^(utm_.+|fbclid|gclid|mc_.+)$/i;

/**
 * The address a story is known by, without what only counts clicks, so that two feeds that link to one page
 * give the same one. Null when the link is not a web page.
 */
export function canonicalUrl(link: string, feedUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim(), feedUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  for (const name of [...url.searchParams.keys()]) {
    if (trackingParameter.test(name)) {
      url.searchParams.delete(name);
    }
  }
  url.hash = "";
  return url.toString();
}
