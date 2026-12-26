import { fingerprintOf } from "./ArticleText.ts";
import { constants } from "./Constants.ts";
import type { Article, TrustTier } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";
import { compareText } from "./Order.ts";
import { isReaderFeed } from "./ReaderFeeds.ts";
import { type Fingerprint, hamming } from "./Text.ts";

export type TrustOf = (sourceId: string) => TrustTier;

type Fingerprinted = { article: Article; fingerprint: Fingerprint };

function fingerprinted(article: Article): Fingerprinted {
  return { article, fingerprint: fingerprintOf(article) };
}

/** Two issues of a feed the reader added that gives nothing but a headline, the same one each time. */
function areIssues(a: Article, b: Article): boolean {
  return a.sourceId === b.sourceId && isReaderFeed(a.sourceId) && a.standfirst === null && b.standfirst === null;
}

function isCopy(a: Fingerprinted, b: Fingerprinted): boolean {
  return (
    a.article.canonicalUrl === b.article.canonicalUrl ||
    (hamming(a.fingerprint, b.fingerprint) <= constants.duplicateMaxHamming && !areIssues(a.article, b.article))
  );
}

/** Tells whether an article is one of these, or a copy of one at another address. */
export function copiesOf(articles: readonly Article[]): (article: Article) => boolean {
  const known = articles.map(fingerprinted);
  return (article) => {
    if (known.length === 0) {
      return false;
    }
    const candidate = fingerprinted(article);
    return known.some((entry) => isCopy(entry, candidate));
  };
}

/** Higher trust first, then a feed of the Section being filled, then the earliest published, then id. */
function preferredFirst(trustOf: TrustOf, isOfSection: (article: Article) => boolean) {
  return (a: Article, b: Article): number =>
    trustTiers.indexOf(trustOf(a.sourceId)) - trustTiers.indexOf(trustOf(b.sourceId)) ||
    Number(isOfSection(b)) - Number(isOfSection(a)) ||
    a.publishedAt - b.publishedAt ||
    compareText(a.id, b.id);
}

/**
 * One copy of each article: the same canonical URL or near-identical text is one article, and the copy
 * from the higher-trust source, then from a feed of the Story's Section, then the earliest, is kept.
 * Returned in that order of preference.
 */
export function distinctArticles(
  articles: readonly Article[],
  trustOf: TrustOf,
  isOfSection: (article: Article) => boolean,
): Article[] {
  const kept: Fingerprinted[] = [];
  for (const article of [...articles].sort(preferredFirst(trustOf, isOfSection))) {
    const candidate = fingerprinted(article);
    if (!kept.some((other) => isCopy(other, candidate))) {
      kept.push(candidate);
    }
  }
  return kept.map((entry) => entry.article);
}
