import { constants } from "./Constants.ts";
import { nextDelivery } from "./Delivery.ts";
import type { Article, Edition, EditionItem, Paper, PaperSource, Reason, Section, Story } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";
import { articleText, distinctArticles } from "./Duplicates.ts";
import { compareText } from "./Order.ts";
import { type StoryFactors, scoreStory } from "./Scoring.ts";
import { containsPhrase, isUsableStandfirst } from "./Text.ts";

type SectionReason = Extract<Reason, { kind: "section" }>;
type SectionMatch = { section: Section; via: StoryFactors["via"]; reason: SectionReason };

/** A Story that can go in this Edition, seen through the Paper's own sources. */
type Candidate = {
  key: string;
  /** One copy of each of the Paper's articles about the Story, in the order they would be shown. */
  shownOrder: Article[];
  section: Section;
  score: number;
  newestPublishedAt: number;
  reasons: Reason[];
};

type Placed = { candidate: Candidate; article: Article; extra: Reason[] };

/** Highest score first, then the newest article, then the Story key, so the order is total. */
function ranked(a: Candidate, b: Candidate): number {
  return b.score - a.score || b.newestPublishedAt - a.newestPublishedAt || compareText(a.key, b.key);
}

/**
 * Builds one Edition of a Paper from the catalogue's Stories (docs/specs/003-edition-assembly.md). Only
 * the Paper's settings, the articles and the cutoff are read, and the same inputs give a deep-equal Edition
 * whatever order the Stories and their articles come in.
 */
export function assembleEdition(
  paper: Paper,
  stories: readonly Story[],
  previousEdition: Edition | null,
  cutoff: number,
): Edition {
  const muted = new Set(paper.rules.flatMap((rule) => (rule.kind === "mute_source" ? [rule.sourceId] : [])));
  const excluded = paper.rules.flatMap((rule) => (rule.kind === "exclude_keyword" ? [rule.keyword] : []));
  const sectionKeywords = paper.rules.flatMap((rule) => (rule.kind === "section_keyword" ? [rule] : []));
  const sources = new Map(
    paper.sources.filter((source) => !muted.has(source.sourceId)).map((source) => [source.sourceId, source]),
  );
  const sourceOf = (article: Article): PaperSource => sources.get(article.sourceId) as PaperSource;
  const trustOf = (sourceId: string): PaperSource["trust"] => (sources.get(sourceId) as PaperSource).trust;
  const windowStart = previousEdition?.cutoff ?? cutoff - constants.firstEditionLookbackMs;

  /** The article shown: highest trust, then a usable standfirst, then an image, then the earliest. */
  const shownFirst = (a: Article, b: Article): number =>
    trustTiers.indexOf(trustOf(a.sourceId)) - trustTiers.indexOf(trustOf(b.sourceId)) ||
    Number(isUsableStandfirst(b)) - Number(isUsableStandfirst(a)) ||
    Number(b.imageUrl !== null) - Number(a.imageUrl !== null) ||
    a.publishedAt - b.publishedAt ||
    compareText(a.id, b.id);
  /** A feed's own date, but never later than when the article was first seen, so a future date earns nothing. */
  const datedAt = (article: Article): number => Math.min(article.publishedAt, article.firstSeenAt);

  const matchIn = (section: Section, articles: Article[]): SectionMatch | null => {
    const bySource = articles.find((article) => sourceOf(article).sectionId === section.id);
    if (bySource !== undefined) {
      return {
        section,
        via: "source",
        reason: { kind: "section", sectionId: section.id, via: "source", sourceId: bySource.sourceId },
      };
    }
    const byKeyword = sectionKeywords.find(
      (rule) =>
        rule.sectionId === section.id && articles.some((article) => containsPhrase(articleText(article), rule.keyword)),
    );
    return byKeyword === undefined
      ? null
      : {
          section,
          via: "keyword",
          reason: { kind: "section", sectionId: section.id, via: "keyword", keyword: byKeyword.keyword },
        };
  };

  /** The Section where the Story scores highest: the best match, then the earlier Section. */
  const bestSection = (articles: Article[]): SectionMatch | null => {
    let best: SectionMatch | null = null;
    for (const section of paper.sections) {
      const match = matchIn(section, articles);
      if (match !== null && (best === null || constants.sectionMatch[match.via] > constants.sectionMatch[best.via])) {
        best = match;
      }
    }
    return best;
  };

  const candidates = stories.flatMap((story): Candidate[] => {
    const own = story.articles.filter(
      (article) =>
        sources.has(article.sourceId) &&
        article.firstSeenAt <= cutoff &&
        !excluded.some((keyword) => containsPhrase(articleText(article), keyword)),
    );
    if (!own.some((article) => article.firstSeenAt > windowStart)) {
      return [];
    }
    const articles = distinctArticles(own, trustOf).sort(shownFirst);
    const match = bestSection(articles);
    if (match === null) {
      return [];
    }
    const best = articles[0] as Article;
    const factors: StoryFactors = {
      via: match.via,
      trust: sourceOf(best).trust,
      newestPublishedAt: Math.max(...articles.map(datedAt)),
      sources: new Set(articles.map((article) => article.sourceId)).size,
    };
    return [
      {
        key: story.key,
        shownOrder: articles,
        section: match.section,
        score: scoreStory(factors, cutoff),
        newestPublishedAt: factors.newestPublishedAt,
        reasons: [
          match.reason,
          { kind: "trust", sourceId: best.sourceId, tier: factors.trust },
          { kind: "coverage", sources: factors.sources },
          { kind: "recency", newestPublishedAt: factors.newestPublishedAt },
        ],
      },
    ];
  });

  const placed = new Map<string, Placed[]>(paper.sections.map((section) => [section.id, []]));
  for (const candidate of candidates.sort(ranked)) {
    const items = placed.get(candidate.section.id) as Placed[];
    if (items.length >= candidate.section.budget) {
      continue;
    }
    const article = candidate.shownOrder.find(
      (option) =>
        items.filter((item) => item.article.sourceId === option.sourceId).length < constants.storiesPerSourcePerSection,
    );
    if (article !== undefined) {
      const first = candidate.shownOrder[0] as Article;
      const extra: Reason[] = article === first ? [] : [{ kind: "source_cap", sourceId: first.sourceId }];
      items.push({ candidate, article, extra });
    }
  }

  const frontPage: Placed[] = [];
  for (const entry of [...placed.values()].flat().sort((a, b) => ranked(a.candidate, b.candidate))) {
    if (frontPage.length === constants.frontPage.size) {
      break;
    }
    const sameSection = frontPage.filter((item) => item.candidate.section === entry.candidate.section).length;
    const sameSource = frontPage.filter((item) => item.article.sourceId === entry.article.sourceId).length;
    if (sameSection < constants.frontPage.perSection && sameSource < constants.frontPage.perSource) {
      frontPage.push(entry);
    }
  }

  const itemOf = (entry: Placed, extra: Reason[]): EditionItem => ({
    storyKey: entry.candidate.key,
    article: entry.article,
    score: entry.candidate.score,
    reasons: [...entry.candidate.reasons, ...entry.extra, ...extra],
  });
  const onFrontPage = new Set(frontPage);
  const front = frontPage.map((entry, index) => itemOf(entry, [{ kind: "front_page", rank: index + 1 }]));
  const sections = paper.sections.map((section) => ({
    sectionId: section.id,
    items: (placed.get(section.id) as Placed[])
      .filter((entry) => !onFrontPage.has(entry))
      .map((entry) => itemOf(entry, [])),
  }));

  return {
    paperId: paper.id,
    windowStart,
    cutoff,
    frontPage: front,
    sections,
    storyCount: front.length + sections.reduce((total, section) => total + section.items.length, 0),
    nextDelivery: nextDelivery(paper, cutoff),
  };
}
