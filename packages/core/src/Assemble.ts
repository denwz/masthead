import { itemsOf } from "./Bundle.ts";
import { constants } from "./Constants.ts";
import { nextDelivery } from "./Delivery.ts";
import type { Article, Edition, EditionItem, Paper, PaperSource, Reason, Section, Story } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";
import { articleText, copiesOf, distinctArticles } from "./Duplicates.ts";
import { generalFeeds } from "./GeneralFeeds.ts";
import { compareText } from "./Order.ts";
import { type StoryFactors, scoreStory } from "./Scoring.ts";
import { containsPhrase, isUsableStandfirst } from "./Text.ts";

type SectionReason = Extract<Reason, { kind: "section" }>;

/** A Story that can go in this Edition, seen through the Paper's own sources. */
type Candidate = {
  key: string;
  /** False for an older Story, which only fills a place no new one takes. */
  isNew: boolean;
  /** One copy of each of the Paper's articles about the Story, in the order they would be shown. */
  shownOrder: Article[];
  section: Section;
  score: number;
  newestPublishedAt: number;
  reasons: Reason[];
};

type Placed = { candidate: Candidate; article: Article; extra: Reason[] };

/** New before older, then the highest score, the newest article and the Story key, so the order is total. */
function ranked(a: Candidate, b: Candidate): number {
  return (
    Number(b.isNew) - Number(a.isNew) ||
    b.score - a.score ||
    b.newestPublishedAt - a.newestPublishedAt ||
    compareText(a.key, b.key)
  );
}

/** The Front Page's Stories in order: new before older, and from as many sources and Sections as there are. */
function chooseFrontPage(placed: readonly Placed[]): Placed[] {
  const { share, min, max, varied, most } = constants.frontPage;
  const size = Math.min(max, Math.max(min, Math.round(placed.length * share)));
  const byRank = (a: Placed, b: Placed): number => ranked(a.candidate, b.candidate);
  const moreFromSections = { perSection: most.perSection, perSource: varied.perSource };
  const chosen = new Set<Placed>();
  for (const isNew of [true, false]) {
    const inOrder = placed.filter((entry) => entry.candidate.isNew === isNew).sort(byRank);
    for (const { perSection, perSource } of [varied, moreFromSections, most]) {
      for (const entry of inOrder) {
        const sameSection = [...chosen].filter((item) => item.candidate.section === entry.candidate.section).length;
        const sameSource = [...chosen].filter((item) => item.article.sourceId === entry.article.sourceId).length;
        if (chosen.size < size && !chosen.has(entry) && sameSection < perSection && sameSource < perSource) {
          chosen.add(entry);
        }
      }
    }
  }
  return [...chosen].sort(byRank);
}

/**
 * Builds one Edition of a Paper from the catalogue's Stories (docs/specs/003-edition-assembly.md). Only
 * the Paper's settings, the articles and the cutoff are read, and the same inputs give a deep-equal Edition
 * whatever order the Stories and their articles come in. Places that Stories new since the previous Edition
 * leave go to older ones that neither it nor `earlierEditions` printed (spec 015).
 */
export function assembleEdition(
  paper: Paper,
  stories: readonly Story[],
  previousEdition: Edition | null,
  cutoff: number,
  earlierEditions: readonly Edition[] = [],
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
  const fillStart = cutoff - constants.fillLookbackMs;
  const printed = [...(previousEdition === null ? [] : [previousEdition]), ...earlierEditions].flatMap(itemsOf);
  const printedKeys = new Set(printed.map((item) => item.storyKey));
  const wasPrinted = copiesOf(printed.map((item) => item.article));

  const feeds =
    (section: Section) =>
    (article: Article): boolean =>
      sourceOf(article).sectionId === section.id;
  /**
   * The article shown: highest trust, then from a feed of the Story's Section, then a usable standfirst, then an
   * image, then the earliest.
   */
  const shownFirst =
    (section: Section) =>
    (a: Article, b: Article): number =>
      trustTiers.indexOf(trustOf(a.sourceId)) - trustTiers.indexOf(trustOf(b.sourceId)) ||
      Number(feeds(section)(b)) - Number(feeds(section)(a)) ||
      Number(isUsableStandfirst(b)) - Number(isUsableStandfirst(a)) ||
      Number(b.imageUrl !== null) - Number(a.imageUrl !== null) ||
      a.publishedAt - b.publishedAt ||
      compareText(a.id, b.id);
  /** A feed's own date, but never later than when the article was first seen, so a future date earns nothing. */
  const datedAt = (article: Article): number => Math.min(article.publishedAt, article.firstSeenAt);

  const wordFor = (section: Section, articles: readonly Article[]) =>
    sectionKeywords.find(
      (rule) =>
        rule.sectionId === section.id && articles.some((article) => containsPhrase(articleText(article), rule.keyword)),
    );
  const fedBy = (articles: readonly Article[]): Section | undefined =>
    paper.sections.find((section) => articles.some(feeds(section)));
  /** The closest match (spec 015): a word the reader chose, then a feed about one subject, then a general feed. */
  const sectionFor = (articles: readonly Article[]): Section | undefined =>
    paper.sections.find((section) => wordFor(section, articles) !== undefined) ??
    fedBy(articles.filter((article) => !generalFeeds.has(article.sourceId))) ??
    fedBy(articles);
  const sectionReason = (section: Section, articles: readonly Article[]): SectionReason => {
    const feeding = articles.find(feeds(section));
    return feeding === undefined
      ? {
          kind: "section",
          sectionId: section.id,
          via: "keyword",
          keyword: (wordFor(section, articles) as { keyword: string }).keyword,
        }
      : { kind: "section", sectionId: section.id, via: "source", sourceId: feeding.sourceId };
  };

  const candidates = stories.flatMap((story): Candidate[] => {
    const own = story.articles.filter(
      (article) =>
        sources.has(article.sourceId) &&
        article.firstSeenAt <= cutoff &&
        !excluded.some((keyword) => containsPhrase(articleText(article), keyword)),
    );
    const isNew = own.some((article) => article.firstSeenAt > windowStart && !wasPrinted(article));
    const canFill = (): boolean =>
      own.some((article) => article.firstSeenAt > fillStart) && !printedKeys.has(story.key) && !own.some(wasPrinted);
    if (!isNew && !canFill()) {
      return [];
    }
    const section = sectionFor(own);
    if (section === undefined) {
      return [];
    }
    const articles = distinctArticles(own, trustOf, feeds(section)).sort(shownFirst(section));
    const reason = sectionReason(section, [...articles, ...own]);
    const best = articles[0] as Article;
    const factors: StoryFactors = {
      via: reason.via,
      trust: sourceOf(best).trust,
      newestPublishedAt: Math.max(...articles.map(datedAt)),
      sources: new Set(articles.map((article) => article.sourceId)).size,
    };
    return [
      {
        key: story.key,
        isNew,
        shownOrder: articles,
        section,
        score: scoreStory(factors, cutoff),
        newestPublishedAt: factors.newestPublishedAt,
        reasons: [
          reason,
          { kind: "trust", sourceId: best.sourceId, tier: factors.trust },
          { kind: "coverage", sources: factors.sources },
          { kind: "recency", newestPublishedAt: factors.newestPublishedAt },
          ...(isNew ? [] : [{ kind: "filled" } as const]),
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

  const frontPage = chooseFrontPage([...placed.values()].flat());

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
