import { cappedSiteOf } from "./CappedSites.ts";
import { constants } from "./Constants.ts";
import type { Article, Edition, EditionItem, Paper } from "./Domain.ts";
import { copiesOf } from "./Duplicates.ts";
import { mutedIn } from "./Rules.ts";
import { wholeSentences } from "./Sentences.ts";
import { withoutTruncationMark } from "./Text.ts";

const endsSentence = /[.!?؟۔।॥。！？]["'”’»)\]」』）]*$/u;

/**
 * A story from a site we suggested, with a summary of whole sentences up to our limit, or none when the first is
 * longer (docs/specs/022-news-from-your-country.md, item 5). What the feed cut off in the middle of a sentence is left
 * out. A publisher in CappedSites.ts keeps its summary as the feed gives it.
 */
export function withShortSummary(article: Article): Article {
  const { standfirst, excerptTruncated } = article;
  if (standfirst === null || cappedSiteOf(article.canonicalUrl) !== undefined) {
    return article;
  }
  const text = excerptTruncated ? withoutTruncationMark(standfirst) : standfirst;
  const isWhole = !excerptTruncated || endsSentence.test(text);
  const short = wholeSentences(
    text,
    (part) => part.length <= constants.suggestedSummaryCharacters && (isWhole || part.length < text.length),
  );
  return { ...article, standfirst: short, excerptTruncated: false };
}

/** Tells whether an article is one of these printed ones or a copy, also when it was printed with a shorter summary. */
export function printedCopiesOf(printed: readonly Article[]): (article: Article) => boolean {
  const isCopy = copiesOf(printed);
  return (article) => isCopy(article) || isCopy(withShortSummary(article));
}

/** The sites we suggested that this Paper prints: those its reader ticked and hasn't left out since. */
export function suggestedIn({ sources, rules }: Pick<Paper, "sources" | "rules">): ReadonlySet<string> {
  const muted = mutedIn(rules);
  return new Set(
    sources.filter(({ sourceId, feed }) => feed?.suggested && !muted.has(sourceId)).map(({ sourceId }) => sourceId),
  );
}

/** An Edition with each article changed. */
export function withArticles(edition: Edition, change: (article: Article) => Article): Edition {
  const changed = (item: EditionItem): EditionItem => ({ ...item, article: change(item.article) });
  return {
    ...edition,
    frontPage: edition.frontPage.map(changed),
    sections: edition.sections.map((section) => ({ ...section, items: section.items.map(changed) })),
  };
}
