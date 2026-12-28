import type { Article } from "./Domain.ts";
import { type Fingerprint, type PhraseWords, phraseWords, simhash } from "./Text.ts";

/** The text two copies of one article share: headline and standfirst. */
export function articleText(article: Pick<Article, "title" | "standfirst">): string {
  return `${article.title} ${article.standfirst ?? ""}`;
}

/** Works something out once for each article, and forgets it with the article. Articles never change. */
function oncePerArticle<T extends object | string>(work: (article: Article) => T): (article: Article) => T {
  const known = new WeakMap<Article, T>();
  return (article) => {
    const before = known.get(article);
    if (before !== undefined) {
      return before;
    }
    const result = work(article);
    known.set(article, result);
    return result;
  };
}

export const fingerprintOf: (article: Article) => Fingerprint = oncePerArticle((article) =>
  simhash(articleText(article)),
);

/** The article's words, for the words of the Paper's rules to be looked for in. */
export const wordsOf: (article: Article) => PhraseWords = oncePerArticle((article) =>
  phraseWords(articleText(article)),
);

/**
 * Reads an article's words ahead of printing: nearly all the time of printing goes there. A phone does it article by
 * article, so that a tap needn't wait for a whole Edition (tenet 5).
 */
export function readAhead(article: Article): void {
  fingerprintOf(article);
  wordsOf(article);
}
