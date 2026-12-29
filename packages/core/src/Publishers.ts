import type { Article } from "./Domain.ts";
import { sourceNames } from "./SourceNames.ts";

/** Our names put the edition or subject of a feed in brackets after its publisher: "The Conversation (UK edition)". */
const publishers = new Map(Object.entries(sourceNames).map(([id, name]) => [id, name.replace(/ \([^)]*\)$/, "")]));

/**
 * The host with a dot in front, so that one site's name can't end another's. It is cut out of the address, because
 * reading one as a URL is slow on a phone (as in CappedSites.ts).
 */
function siteOf(article: Article): string {
  return `.${article.canonicalUrl.split("/", 3)[2]}`.replace(/^\.www\./, ".");
}

/**
 * Whether two articles come from one publisher (spec 015, item 6): by the publisher's name for our own feeds, and by
 * the site a story opens at for those the reader added, which have no such name.
 */
export function isSamePublisher(a: Article, b: Article): boolean {
  const publisher = publishers.get(a.sourceId);
  if (a.sourceId === b.sourceId || (publisher !== undefined && publisher === publishers.get(b.sourceId))) {
    return true;
  }
  const site = siteOf(a);
  const other = siteOf(b);
  return site.endsWith(other) || other.endsWith(site);
}
