import { constants } from "./Constants.ts";
import type { Article, TrustTier } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";
import { compareText } from "./Order.ts";
import { type Fingerprint, hamming, simhash } from "./Text.ts";

export type TrustOf = (sourceId: string) => TrustTier;

/** The text two copies of one article share: headline and standfirst. */
export function articleText(article: Pick<Article, "title" | "standfirst">): string {
  return `${article.title} ${article.standfirst ?? ""}`;
}

/** Higher trust first, then the earliest published, then id. */
export function preferredFirst(trustOf: TrustOf): (a: Article, b: Article) => number {
  return (a, b) =>
    trustTiers.indexOf(trustOf(a.sourceId)) - trustTiers.indexOf(trustOf(b.sourceId)) ||
    a.publishedAt - b.publishedAt ||
    compareText(a.id, b.id);
}

/**
 * One copy of each article: the same canonical URL or near-identical text is one article, and the copy
 * from the higher-trust source, then the earliest, is kept. Returned in that order of preference.
 */
export function distinctArticles(articles: readonly Article[], trustOf: TrustOf): Article[] {
  const kept: { article: Article; fingerprint: Fingerprint }[] = [];
  for (const article of [...articles].sort(preferredFirst(trustOf))) {
    const fingerprint = simhash(articleText(article));
    const duplicate = kept.some(
      (other) =>
        other.article.canonicalUrl === article.canonicalUrl ||
        hamming(other.fingerprint, fingerprint) <= constants.duplicateMaxHamming,
    );
    if (!duplicate) {
      kept.push({ article, fingerprint });
    }
  }
  return kept.map((entry) => entry.article);
}
